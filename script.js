const stored = localStorage.getItem('pocketPlanState');
const state = stored ? JSON.parse(stored) : { setup:false, name:'', balance:0, due:[], activity:[], goals:[] };
state.due = Array.isArray(state.due) ? state.due : [];
state.activity = Array.isArray(state.activity) ? state.activity : [];
state.goals = Array.isArray(state.goals) ? state.goals : [];
if (!state.goals.length && state.goal > 0) state.goals.push({name:state.goalName || 'My goal',amount:Number(state.goal),date:''});
delete state.goal; delete state.goalName; delete state.saved; delete state.type;

const $ = selector => document.querySelector(selector);
const money = value => `$${Number(value || 0).toFixed(2)}`;
const clean = value => String(value ?? '').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const save = () => localStorage.setItem('pocketPlanState',JSON.stringify(state));
const displayDate = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : '';
const activityDate = item => item.date ? displayDate(item.date) : (item.when && item.when !== 'Just now' ? item.when : 'Earlier');
const todayValue = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
function legacyActivityDate(item){
  if(item.date)return item.date;
  const date=new Date();
  if(item.when==='Yesterday')date.setDate(date.getDate()-1);
  else if(item.when && !['Today','Just now'].includes(item.when)){const parsed=new Date(`${item.when}, ${date.getFullYear()}`);if(!Number.isNaN(parsed.getTime()))return `${parsed.getFullYear()}-${String(parsed.getMonth()+1).padStart(2,'0')}-${String(parsed.getDate()).padStart(2,'0')}`;}
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
state.activity.forEach(item=>{item.date=legacyActivityDate(item);delete item.when});

function normalizedDueDate(item){
  if(item.date) return item.date;
  if(item.month){const year=new Date().getFullYear();return `${year}-${String(item.month).padStart(2,'0')}-${String(item.day).padStart(2,'0')}`;}
  return '';
}

function renderJarCoins(){
  const jar=$('#jarFill');
  if(jar.children.length)return;
  jar.innerHTML=Array.from({length:60},(_,i)=>{const row=Math.floor(i/6),col=i%6;const x=3+col*26+(row%2?7:0),y=2+row*16,rotate=((i*23)%28)-14,scale=.84+((i*7)%15)/100;return `<span class="coin" style="--coin-x:${x};--coin-y:${y};--coin-rotate:${rotate}deg;--coin-scale:${scale}"></span>`}).join('');
}
function render(){
  renderJarCoins();
  const completedGoals=state.goals.filter(goal=>state.balance>=Number(goal.amount));
  if(completedGoals.length) state.goals=state.goals.filter(goal=>state.balance<Number(goal.amount));
  const dueTotal=state.due.reduce((sum,item)=>sum+Number(item.amount),0);
  $('#balanceAmount').textContent=money(state.balance);
  $('#dueTotal').textContent=money(dueTotal);
  $('#dueSummary').textContent=state.due.length?`${state.due.length} ${state.due.length===1?'thing':'things'} to pay`:'Nothing due yet';
  $('#dueEmpty').hidden=state.due.length>0;
  $('#dueList').innerHTML=state.due.map((item,i)=>`<div class="due-item"><span class="due-icon">&#128197;</span><div class="due-info"><strong>${clean(item.name)}</strong><small>Due ${displayDate(normalizedDueDate(item))}</small></div><span class="due-amount">${money(item.amount)}</span><button class="tiny-button" data-paid="${i}">Paid</button></div>`).join('');
  $('#goalsEmpty').hidden=state.goals.length>0;
  $('#goalsList').innerHTML=state.goals.map((goal,i)=>{const percent=Math.min(100,Math.round(state.balance/goal.amount*100));const dateText=goal.date?`Target: ${displayDate(goal.date)}`:'No target date';return `<div class="goal-entry"><div class="goal-entry-head"><span class="goal-emoji">&#127775;</span><div class="goal-entry-info"><strong>${clean(goal.name)}</strong><small>${money(state.balance)} of ${money(goal.amount)} &middot; ${dateText}</small></div><div class="goal-actions"><button class="goal-action" data-edit-goal="${i}">Edit</button><button class="goal-action delete" data-delete-goal="${i}" aria-label="Delete ${clean(goal.name)}">Delete</button></div></div><div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div><div class="progress-copy"><strong>${percent}% there</strong><span>${money(Math.max(0,goal.amount-state.balance))} to go</span></div></div>`}).join('');
  const jarGoal=state.goals[0];
  const jarPercent=jarGoal?Math.min(100,Math.round(state.balance/jarGoal.amount*100)):0;
  $('#jarFill').style.height=`${jarPercent}%`; $('#jarPercent').textContent=`${jarPercent}%`;
  $('#jarTitle').textContent=jarGoal?jarGoal.name:'Goal jar';
  $('#jarMessage').textContent=jarGoal?(jarPercent>=100?'You did it! 🎉':`${money(Math.max(0,jarGoal.amount-state.balance))} to go`):'Add a goal to fill me!';
  $('#activityEmpty').hidden=state.activity.length>0;
  $('#activityList').innerHTML=state.activity.slice(0,8).map(item=>`<div class="activity-item"><span class="activity-icon">${item.type==='income'?'&#10024;':'&#128717;'}</span><div class="activity-info"><strong>${clean(item.name)}</strong><small>${clean(activityDate(item))}</small></div><span class="activity-amount ${item.type==='income'?'income':''}">${item.type==='income'?'+':'-'}${money(item.amount)}</span></div>`).join('');
  save();
  if(completedGoals.length) celebrateGoal(completedGoals[0].name);
}

function showModal(id){$(`#${id}`).hidden=false;setTimeout(()=>$(`#${id} input:not([type="hidden"])`)?.focus(),30)}
function closeModal(id){const modal=$(`#${id}`);modal.hidden=true;modal.querySelector('form')?.reset()}
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2200)}
function addActivity(name,amount,type){state.activity.unshift({name,amount,type,date:todayValue()})}
function celebrateGoal(name){
  const celebration=$('#goalCelebration'),field=$('#confettiField');
  celebration.querySelector('.celebration-message').textContent='You did it!';
  field.innerHTML=Array.from({length:150},(_,i)=>`<i style="--x:${(i*37)%100};--delay:${(i%24)*.045};--spin:${(i%2?1:-1)*((i%4)+1)};--drift:${((i*19)%150)-75}px"></i>`).join('');
  celebration.classList.remove('celebrating'); void celebration.offsetWidth; celebration.classList.add('celebrating');
  celebration.setAttribute('aria-hidden','false'); playSuccessSound(); toast(`${name} is complete — amazing work!`);
  setTimeout(()=>{celebration.classList.remove('celebrating');celebration.setAttribute('aria-hidden','true')},4200);
}
function playSuccessSound(){
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  const context=new AudioCtx(),now=context.currentTime;
  [[523.25,0,.16],[659.25,.12,.17],[783.99,.24,.22],[1046.5,.38,.42]].forEach(([frequency,delay,duration],index)=>{
    const oscillator=context.createOscillator(),gain=context.createGain();
    oscillator.type=index===3?'triangle':'sine';oscillator.frequency.setValueAtTime(frequency,now+delay);
    gain.gain.setValueAtTime(.0001,now+delay);gain.gain.exponentialRampToValueAtTime(index===3?.16:.11,now+delay+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+delay+duration);
    oscillator.connect(gain).connect(context.destination);oscillator.start(now+delay);oscillator.stop(now+delay+duration+.03);
  });
  setTimeout(()=>context.close(),1000);
}

$('#todayLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}).toUpperCase();
if(!state.setup)showModal('setupModal');
$('#setupForm').onsubmit=e=>{e.preventDefault();state.name=$('#setupName').value.trim();state.balance=Number($('#setupBalance').value);state.setup=true;render();closeModal('setupModal');toast('Your plan is ready!')};
$('#openTransaction').onclick=()=>showModal('transactionModal');
$('#addBalance').onclick=()=>showModal('balanceModal');
$('#addDue').onclick=()=>{$('#dueDate').min=todayValue();showModal('dueModal')};
$('#addGoal').onclick=()=>{$('#goalEditIndex').value='';showModal('goalModal')};
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>closeModal(button.dataset.close));
document.querySelectorAll('.modal-backdrop').forEach(modal=>modal.onclick=e=>{if(e.target===modal&&modal.id!=='setupModal')closeModal(modal.id)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-backdrop:not([hidden])').forEach(modal=>{if(modal.id!=='setupModal')closeModal(modal.id)})});

$('#transactionForm').onsubmit=e=>{e.preventDefault();const amount=Number($('#transactionAmount').value),name=$('#transactionName').value.trim();if(amount>state.balance)return toast('That is more than your current balance.');state.balance-=amount;addActivity(name,amount,'expense');render();closeModal('transactionModal');toast('Your spending is saved.')};
$('#balanceForm').onsubmit=e=>{e.preventDefault();const amount=Number($('#balanceInput').value);state.balance+=amount;addActivity('Added to balance',amount,'income');render();closeModal('balanceModal');toast(`${money(amount)} added to your balance!`)};
$('#dueForm').onsubmit=e=>{e.preventDefault();state.due.push({name:$('#dueName').value.trim(),amount:Number($('#dueAmount').value),date:$('#dueDate').value});state.due.sort((a,b)=>normalizedDueDate(a).localeCompare(normalizedDueDate(b)));render();closeModal('dueModal');toast('Payment added.')};
$('#goalForm').onsubmit=e=>{e.preventDefault();const goal={name:$('#goalName').value.trim(),amount:Number($('#goalAmount').value),date:$('#goalDate').value};const index=$('#goalEditIndex').value;if(index==='')state.goals.push(goal);else state.goals[Number(index)]=goal;render();closeModal('goalModal');toast(index===''?'Goal added!':'Goal updated!')};
$('#goalsList').onclick=e=>{const edit=e.target.closest('[data-edit-goal]'),del=e.target.closest('[data-delete-goal]');if(edit){const i=Number(edit.dataset.editGoal),goal=state.goals[i];$('#goalEditIndex').value=i;$('#goalName').value=goal.name;$('#goalAmount').value=goal.amount;$('#goalDate').value=goal.date||'';showModal('goalModal')}if(del){state.goals.splice(Number(del.dataset.deleteGoal),1);render();toast('Goal removed.')}};
$('#dueList').onclick=e=>{const button=e.target.closest('[data-paid]');if(!button)return;const i=Number(button.dataset.paid),item=state.due[i];if(item.amount>state.balance)return toast('You need more money to pay this.');state.balance-=item.amount;addActivity(`Paid ${item.name}`,item.amount,'expense');state.due.splice(i,1);render();toast('Marked as paid!')};
render();
