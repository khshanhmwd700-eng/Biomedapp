const VERSION = 1;
const MAX = 20;
const MAX_JSON = 8192;
const MAX_NEXT = 1_000_000;
const idPattern = /^f[1-9][0-9]{0,5}$/;
const protoPattern = /^[a-z][a-z0-9-]{0,31}$/;
const finite = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 10_000;
const keys = (o, names) => o && typeof o === 'object' && !Array.isArray(o)
  && Object.keys(o).length === names.length && names.every((key) => Object.hasOwn(o, key));
const empty = () => ({ version: VERSION, next: 1, items: [] });
const result = (ok, error, extra = {}) => ({ ok, ...(error ? { error } : {}), ...extra });

/**
 * x/z denote the centre of a floor footprint. Config dimensions and bounds
 * use the same units as the scene. Edge contact is allowed; overlap isn't.
 * canPlace receives a frozen {id,prototype,x,z,rotation,minX,maxX,minZ,maxZ}
 * and must synchronously return true to allow that entire footprint.
 */
export function createHospitalLayout({ prototypes, bounds, grid = 0.25, canPlace = () => true }) {
  if (!prototypes || typeof prototypes !== 'object' || Array.isArray(prototypes)
      || !Object.values(prototypes).length || Object.values(prototypes).length > 30
      || typeof canPlace !== 'function' || !finite(grid) || grid < 0.01 || grid > 100
      || !bounds || !['minX','maxX','minZ','maxZ'].every(k => finite(bounds[k]))
      || bounds.minX >= bounds.maxX || bounds.minZ >= bounds.maxZ) throw new TypeError('invalid-layout-config');
  const area = Object.freeze({ ...bounds });
  const catalog = new Map();
  for (const [id,p] of Object.entries(prototypes)) {
    if (!protoPattern.test(id) || !p || !finite(p.width) || !finite(p.depth) || p.width <= 0 || p.depth <= 0)
      throw new TypeError('invalid-prototype');
    catalog.set(id, { width: p.width, depth: p.depth });
  }
  const round = n => Math.round(n * 1e6) / 1e6;
  const snap = n => round(Math.round(n / grid) * grid);
  const angle = n => ((Math.round(n / 90) % 4 + 4) % 4) * 90;
  const normalized = (id, v) => {
    if (!v || !catalog.has(v.prototype) || !finite(v.x) || !finite(v.z) || !finite(v.rotation)) return null;
    return { id, prototype: v.prototype, x: snap(v.x), z: snap(v.z), rotation: angle(v.rotation) };
  };
  const footprint = v => {
    const { width,depth } = catalog.get(v.prototype);
    const swap = v.rotation === 90 || v.rotation === 270;
    const dx = (swap ? depth : width) / 2, dz = (swap ? width : depth) / 2;
    return Object.freeze({ ...v, minX:v.x-dx,maxX:v.x+dx,minZ:v.z-dz,maxZ:v.z+dz });
  };
  const placement = (v, other) => {
    const f = footprint(v), epsilon = 1e-9;
    if (f.minX < area.minX-epsilon || f.maxX > area.maxX+epsilon
       || f.minZ < area.minZ-epsilon || f.maxZ > area.maxZ+epsilon) return 'out-of-bounds';
    try { if (canPlace(f) !== true) return 'outside-region'; } catch { return 'outside-region'; }
    if (other.some(p => {
      const b = footprint(p);
      return Math.min(f.maxX,b.maxX) - Math.max(f.minX,b.minX) > epsilon
          && Math.min(f.maxZ,b.maxZ) - Math.max(f.minZ,b.minZ) > epsilon;
    })) return 'overlap';
    return null;
  };
  const validate = s => {
    if (!keys(s,['version','next','items']) || s.version!==VERSION || !Array.isArray(s.items)
      || s.items.length>MAX || !Number.isSafeInteger(s.next) || s.next<1 || s.next>MAX_NEXT) return false;
    const seen = new Set(), previous=[];
    for (const v of s.items) {
      if (!keys(v,['id','prototype','x','z','rotation']) || typeof v.id!=='string' || !idPattern.test(v.id)
        || Number(v.id.slice(1))>=s.next || seen.has(v.id)) return false;
      const item=normalized(v.id,v);
      if (!item || item.x!==v.x || item.z!==v.z || item.rotation!==v.rotation || placement(item,previous)) return false;
      previous.push(item);seen.add(v.id);
    }
    return true;
  };
  const upsert = (s,v) => {
    if (!validate(s)) return result(false,'invalid-layout');
    if (!v || !keys(v,v.id===undefined?['prototype','x','z','rotation']:['id','prototype','x','z','rotation']))
      return result(false,'invalid-item');
    const hasId = v.id!==undefined;
    const idx = hasId?s.items.findIndex(i=>i.id===v.id):-1;
    if (hasId&&idx<0) return result(false,'not-found');
    if (!hasId&&(s.items.length>=MAX||s.next>=MAX_NEXT)) return result(false,'limit');
    const id = hasId?v.id:'f'+s.next, item=normalized(id,v);
    if (!item) return result(false,'invalid-item');
    const denied = placement(item,s.items.filter(i=>i.id!==id));
    if (denied) return result(false,denied);
    const items = s.items.map(i => i.id===id ? item : {...i});
    if (!hasId) items.push(item);
    return result(true,null,{layout:{version:VERSION,next:s.next+Number(!hasId),items},item});
  };
  const remove = (s,id) => {
    if (!validate(s)) return result(false,'invalid-layout');
    if (!s.items.some(i=>i.id===id)) return result(false,'not-found');
    return result(true,null,{layout:{version:VERSION,next:s.next,items:s.items.filter(i=>i.id!==id).map(i=>({...i}))}});
  };
  const serialize = s => validate(s) ? result(true,null,{json:JSON.stringify({
    version:VERSION,next:s.next,items:s.items.map(v=>normalized(v.id,v))
  })}) : result(false,'invalid-layout');
  const parse = raw => {
    if (typeof raw!=='string' || raw.length>MAX_JSON) return result(false,'invalid-layout');
    try {
      const s=JSON.parse(raw);
      return validate(s)?result(true,null,{layout:s}):result(false,'invalid-layout');
    } catch { return result(false,'invalid-layout'); }
  };
  return Object.freeze({ empty, upsert, remove, serialize, parse });
}
