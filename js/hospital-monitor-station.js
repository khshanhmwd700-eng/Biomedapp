import {createTrainingMonitor} from './hospital-training-device.js';

// Controls for a fictional training display. The amplitude has no medical unit.
export function createMonitorStation(THREE, scene, x, z, rotation) {
  const monitor=createTrainingMonitor(THREE,{initial:{power:true,level:.55,time:0}});
  monitor.group.position.set(x,0,z);
  monitor.group.rotation.y=rotation;
  scene.add(monitor.group);
  let power=true,level=.55,last=-Infinity;
  function apply(now){
    last=now;
    monitor.update({power,level,time:now/1000});
  }
  function tick(now,near){
    if(power&&near&&now-last>=83)apply(now);
  }
  function controls(container){
    const panel=document.createElement('section');
    panel.className='monitor-panel'; panel.setAttribute('aria-label','شاشة التدريب الخيالية');
    const title=document.createElement('h3'); title.textContent='شاشة تدريب تفاعلية';
    const text=document.createElement('p');text.textContent='الإشارة اصطناعية بلا وحدات سريرية. التأثير يظهر على شاشة المجسّم في الغرفة.';
    const pwr=document.createElement('button');pwr.type='button';
    const input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.step='5';input.id='trainingMonitorLevel';
    const label=document.createElement('label');label.htmlFor=input.id;label.textContent='سعة الإشارة الاصطناعية';
    const value=document.createElement('output');value.setAttribute('aria-live','polite');
    function sync(){
      input.value=String(Math.round(level*100));input.disabled=!power;
      pwr.textContent=power?'إيقاف شاشة التدريب':'تشغيل شاشة التدريب';
      pwr.setAttribute('aria-pressed',String(power));
      value.textContent=power?'الشاشة تعمل • '+input.value+'٪ من نطاق المحاكاة':'الشاشة متوقفة';
      monitor.group.userData.power=power;monitor.group.userData.level=level;
      panel.dataset.power=String(power);panel.dataset.level=input.value;
    }
    pwr.addEventListener('click',()=>{power=!power;apply(performance.now());sync();});
    input.addEventListener('input',()=>{level=Number(input.value)/100;apply(performance.now());sync();});
    panel.append(title,text,pwr,label,input,value);
    container.append(panel);
    sync();
  }
  return {tick,controls};
}
