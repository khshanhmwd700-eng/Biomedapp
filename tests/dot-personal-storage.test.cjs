const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function fixture(existing = new Map()) {
  let failWrite = false;
  const toasts = [], nodes = new Map();
  const getNode = id => {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, {
        value: "", innerHTML: "", textContent: "", style: {},
        classList: { add: k=>classes.add(k), remove:k=>classes.delete(k), contains:k=>classes.has(k) }
      });
    }
    return nodes.get(id);
  };
  const stub = {
    document:{readyState:"loading", addEventListener(){}, getElementById:getNode},
    navigator:{}, location:{}, setTimeout(){}, clearTimeout(){},
    localStorage:{
      getItem:k=>existing.get(k)??null,
      setItem:(k,v)=>{if(failWrite)throw Error("Fictional browser storage quota");existing.set(k,v);}
    },
    closeBox:id=>getNode(id).classList.remove("open"),
    recordCloudActivity:()=>{throw Error("Personal library actions should not log to the cloud");}
  };
  stub.window=stub;
  const cx=vm.createContext(stub);
  for(const name of ["app","auth"]){
    vm.runInContext(readFileSync(path.join(__dirname,"../js/"+name+".js"),"utf8"),cx);
  }
  cx.showToast=message=>toasts.push(message);
  return {
    app:cx,toasts,nodes,ls:existing,user:id=>cx.setSessionUserSafe(id?{id}:null),
    fail:()=>{failWrite=true;},
    addNote(text){getNode("studentNoteInput").value=text;return cx.saveStudentNote();},
    opened:id=>getNode(id).classList.contains("open")
  };
}
const field = (rows,k) => Array.from(rows,x=>x[k]);

test("notes and favourites persist under the intended fictional account and guest scopes",()=>{
 const w=fixture();w.addNote("Guest reference");w.app.toggleFavorite({id:"g",title:"Guest topic"});
 w.user("fixture-a");w.addNote("Student A draft");w.app.toggleFavorite({id:"a",title:"A topic"});
 w.user("fixture-b");w.addNote("Student B draft");w.app.toggleFavorite({id:"b",title:"B topic"});
 assert.deepEqual(field(w.app.getStudentNotes(),"text"),["Student B draft"]);
 assert.deepEqual(field(w.app.getFavorites(),"id"),["b"]);
 const afterReload=fixture(w.ls);
 afterReload.user("fixture-a");
 assert.deepEqual(field(afterReload.app.getStudentNotes(),"text"),["Student A draft"]);
 assert.deepEqual(field(afterReload.app.getFavorites(),"id"),["a"]);
 afterReload.user(null);
 assert.deepEqual(field(afterReload.app.getStudentNotes(),"text"),["Guest reference"]);
 assert.deepEqual(field(afterReload.app.getFavorites(),"id"),["g"]);
});

test("the proposed migration leaves unmapped legacy records intact",()=>{
 const oldNotes='[{"id":"legacy","text":"Legacy example"}]';
 const map=new Map([["biomed_student_notes_v25",oldNotes],["biomed_favorites_v25",'[{"id":"legacy"}]']]);
 const w=fixture(map);w.user("fictional-student");
 assert.equal(w.app.getStudentNotes().length,0);assert.equal(w.app.getFavorites().length,0);
 assert.equal(w.ls.get("biomed_student_notes_v25"),oldNotes);
 assert.equal(w.ls.get("biomed_favorites_v25"),'[{"id":"legacy"}]');
});

test("session change dismisses stale open panels and clears unsaved note input",()=>{
 const w=fixture();w.user("fictional-student");
 w.app.openStudentNotesModal(); w.app.openFavoritesModal();
 w.nodes.get("studentNoteInput").value="Unsaved fictional draft";
 assert.equal(w.opened("studentNotesModal"),true);
 w.user("fictional-student");
 assert.equal(w.opened("studentNotesModal"),true);
 w.user(null);
 assert.equal(w.opened("studentNotesModal"),false);assert.equal(w.opened("favoritesModal"),false);
 assert.equal(w.nodes.get("studentNoteInput").value,"");
});

test("failed browser storage preserves notes and reports failure for both tools",()=>{
 const w=fixture();w.fail();
 assert.equal(w.addNote("Keep this draft"),false);
 assert.equal(w.nodes.get("studentNoteInput").value,"Keep this draft");
 assert.equal(w.app.toggleFavorite({id:"fixture-item"}),false);
 assert.equal(w.app.getFavorites().length,0);
 assert.ok(w.toasts.every(t=>/تعذّر/.test(t)));
});

test("a fictional student can edit or remove a favourite and delete their note",()=>{
 const w=fixture();w.user("fictional-student");
 assert.equal(w.app.toggleFavorite({id:"entry",title:"Course"}),true);
 assert.equal(w.app.editFavoriteNote("entry"," Own comment "),true);
 assert.equal(w.app.getFavorites()[0].note,"Own comment");
 assert.equal(w.app.removeFavoriteById("entry"),true);
 assert.equal(w.app.getFavorites().length,0);
 assert.equal(w.addNote("Ordinary note"),true);
 assert.equal(w.app.deleteStudentNote(w.app.getStudentNotes()[0].id),true);
 assert.equal(w.app.getStudentNotes().length,0);
});


test("note capacity preserves older notes and keeps the new draft visible",()=>{
 const w=fixture();w.user("fictional-student");
 for(let i=0;i<40;i++)assert.equal(w.addNote("Draft "+i),true);
 assert.equal(w.addNote("New unsaved entry"),false);
 assert.equal(w.app.getStudentNotes().length,40);
 assert.equal(w.app.getStudentNotes().at(-1).text,"Draft 0");
 assert.equal(w.nodes.get("studentNoteInput").value,"New unsaved entry");
});
