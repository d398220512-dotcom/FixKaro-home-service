import { pocketbase } from '../lib/pocketbase'

export type MechanicIdentity = { id:string; mechanicCode?:string; fullName:string; phone?:string; approvalStatus?:string; created?:string }
export type MechanicDocument = { id:string; documentType:'aadhaar'|'pan'|'other'; documentNumber:string; documentFile:string; created:string }

function client() { if (!pocketbase || !pocketbase.authStore.isValid) throw new Error('Please sign in first.'); return pocketbase }
function role() { return (client().authStore.model as {role?:string}|null)?.role }

export async function loadMyMechanicIdentity() {
  const pb=client(); if(role()!=='mechanic') throw new Error('Mechanic login required.');
  const rows=await pb.collection('mechanic_profiles').getFullList<MechanicIdentity>({filter:pb.filter('user = {:user}',{user:pb.authStore.model?.id}),sort:'-created',perPage:1});
  return rows[0]||null;
}
export async function loadMyMechanicDocuments() {
  const pb=client(); if(role()!=='mechanic') throw new Error('Mechanic login required.');
  return pb.collection('mechanic_documents').getFullList<MechanicDocument>({filter:pb.filter('mechanic = {:user}',{user:pb.authStore.model?.id}),sort:'-created'});
}
export async function uploadMyMechanicDocument(input:{documentType:'aadhaar'|'pan';documentNumber:string;file:File}) {
  const pb=client(); if(role()!=='mechanic') throw new Error('Mechanic login required.');
  const form=new FormData(); form.append('mechanic',String(pb.authStore.model?.id)); form.append('documentType',input.documentType);
  form.append('documentNumber',input.documentNumber.slice(-4)); form.append('documentFile',input.file);
  return pb.collection('mechanic_documents').create(form);
}
export async function loadOwnerMechanics() {
  const pb=client(); if(role()!=='owner') throw new Error('Owner login required.');
  return pb.collection('mechanic_profiles').getFullList<MechanicIdentity>({sort:'-created'});
}
export async function issueMechanicId(profileId:string,mechanicCode:string) {
  const pb=client(); if(role()!=='owner') throw new Error('Owner login required.');
  return pb.send<{mechanicId:string;profileId:string}>('/api/fixkaro/mechanics/'+encodeURIComponent(profileId)+'/issue-id',{method:'POST',body:{mechanicCode}});
}
export async function loadMechanicHistoryByCode(code:string) {
  const pb=client(); if(role()!=='owner') throw new Error('Owner login required.');
  return pb.send<any>('/api/fixkaro/mechanics/by-code/'+encodeURIComponent(code)+'/history');
}

export async function loadOwnerMechanicDocuments(userId:string) {
  const pb=client(); if(role()!=='owner') throw new Error('Owner login required.');
  const records=await pb.collection('mechanic_documents').getFullList<MechanicDocument>({filter:pb.filter('mechanic = {:user}',{user:userId}),sort:'-created'});
  const token=await pb.files.getToken();
  return records.map(record=>({...record,fileUrl:pb.files.getURL(record,record.documentFile,{token})}));
}
