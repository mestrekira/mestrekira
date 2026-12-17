(() => {
 'use strict';
 const $=id=>document.getElementById(id); let token=null,page=1,hasMore=false,busy=false,target=null,deletionEnabled=false;
 const show=text=>$('notice').textContent=text;
 const date=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Nenhum registro';
 function reset(){token=null;target=null;$('users').replaceChildren();$('password').value='';$('code').value='';$('panel').hidden=true;$('login').hidden=false;if($('delete-dialog').open)$('delete-dialog').close();}
 async function request(path,body){
  const response=await fetch(window.api.BASE_URL+path,{method:body===undefined?'GET':'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  let data;try{data=await response.json();}catch{throw Error('Resposta inválida. Atualize o painel antes de tentar novamente.');}
  if(response.status===401&&path!=='/admin/auth/login'){reset();throw Error('Sessão administrativa inválida ou expirada. Entre novamente.');}
  if(!response.ok)throw Error(typeof data.message==='string'?data.message:'Não foi possível concluir a operação.');return data;
 }
 async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){show(e.message||'Falha de comunicação. Atualize antes de tentar novamente.');}finally{busy=false;}}
 async function refresh(){
  const summary=await request('/admin/monitor');deletionEnabled=summary.deletionEnabled===true;$('total').textContent=summary.users;$('active').textContent=summary.active30;$('possible').textContent=summary.possibleInactive6;$('inactive').textContent=summary.inactive6;$('unrecorded').textContent=summary.noRecordedActivity;
  $('tracking').textContent=`Acompanhamento seguro iniciado em ${date(summary.trackingStartedAt)}. Contas inativas protegidas por acesso vigente ou outra condição: ${summary.protectedInactive}. ${deletionEnabled?'Exclusão administrativa habilitada.':'Exclusão administrativa desativada até validação.'}`;
  const result=await request(`/admin/monitor/users?filter=${encodeURIComponent($('filter').value)}&page=${page}`);hasMore=!!result.hasMore;$('page').textContent=`Página ${page}`;$('previous').disabled=page<=1;$('next').disabled=!hasMore;$('users').replaceChildren();
  if(!result.users.length){const p=document.createElement('p');p.textContent='Nenhuma conta encontrada neste filtro.';$('users').append(p);}
  for(const user of result.users){
   const card=document.createElement('article');card.className='person';const name=document.createElement('strong');name.textContent=`${user.name} — ${user.email}`;
   const details=document.createElement('p');details.textContent=`Cadastro: ${date(user.createdAt)}. Última atividade registrada: ${date(user.lastActivityAt)}.`;
   const status=document.createElement('p');
   if(user.blockedReason) status.textContent=`Protegida da limpeza: ${user.blockedReason}.`;
   else if(!user.inactive6&&user.possibleInactive6) status.textContent='Possível inatividade: ainda não há acompanhamento suficiente para enviar aviso ou excluir.';
   else if(!user.inactive6) status.textContent='Não atende aos critérios de inatividade.';
   else if(user.noticeStatus==='sent'&&!user.noticeStillValid) status.textContent='O aviso anterior perdeu a validade por novo acesso ou alteração de e-mail.';
   else if(user.noticeStatus==='sent') status.textContent=`Aviso aceito pelo provedor em ${date(user.noticeSentAt)}. ${user.noticeElapsed?'Prazo mínimo de envio transcorrido; confirme a entrega no Resend.':'Aguardando o prazo de 14 dias.'}`;
   else if(user.noticeStatus==='sending') status.textContent='Aviso em processamento. Aguarde antes de tentar novamente.';
   else if(user.noticeStatus==='failed') status.textContent='O último envio falhou; a conta não está liberada para exclusão.';
   else status.textContent='Conta sem aviso válido.';
   card.append(name,details,status);
   if(user.inactive6&&!user.blockedReason&&!(user.noticeStatus==='sent'&&user.noticeStillValid)){
    const button=document.createElement('button');button.type='button';button.className='btn btn-secondary';button.textContent='Enviar aviso por e-mail';button.addEventListener('click',()=>run(async()=>{
     if(!window.confirm(`Enviar aviso de possível exclusão para ${user.email}?`))return;
     await request(`/admin/monitor/users/${encodeURIComponent(user.id)}/notice`,{});await refresh();show('Aviso aceito pelo serviço de e-mail. A entrega deve ser conferida no Resend.');
    }));card.append(button);
   }
   if(deletionEnabled&&user.inactive6&&!user.blockedReason&&user.noticeStatus==='sent'&&user.noticeStillValid&&user.noticeElapsed){
    const button=document.createElement('button');button.type='button';button.className='btn danger';button.textContent='Revisar exclusão';button.addEventListener('click',()=>{target=user;$('delete-form').reset();$('delete-person').textContent=`Conta: ${user.name} — ${user.email}. Aviso aceito em ${date(user.noticeSentAt)}.`;$('delete-dialog').showModal();});card.append(button);
   }
   $('users').append(card);
  }
 }
 $('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const credentials={email:$('email').value,password:$('password').value,code:$('code').value};$('password').value='';$('code').value='';const data=await request('/admin/auth/login',credentials);if(typeof data.token!=='string'||!data.token)throw Error('Sessão não retornada.');token=data.token;$('login').hidden=true;$('panel').hidden=false;await refresh();show('Painel atualizado.');});});
 $('filter').addEventListener('change',()=>{page=1;run(refresh);});$('refresh').addEventListener('click',()=>run(refresh));
 $('previous').addEventListener('click',()=>{if(page>1){page--;run(refresh);}});$('next').addEventListener('click',()=>{if(hasMore){page++;run(refresh);}});
 $('cancel-delete').addEventListener('click',()=>{$('delete-dialog').close();target=null;});
 $('delete-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{if(!target)return;const id=target.id;const body={deliveryConfirmed:$('delivery').checked,confirmation:$('confirmation').value,code:$('delete-code').value};$('delete-code').value='';await request(`/admin/monitor/users/${encodeURIComponent(id)}/delete`,body);$('delete-dialog').close();target=null;await refresh();show('Conta excluída.');});});
 $('logout').addEventListener('click',()=>run(async()=>{try{if(token)await request('/admin/auth/logout',{});}finally{reset();show('Sessão administrativa encerrada.');}}));
})();
