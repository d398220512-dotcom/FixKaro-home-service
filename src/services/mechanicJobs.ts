import { pocketbase } from '../lib/pocketbase'
export type MechanicJob = {id:string;bookingCode:string;service:string;serviceId:string;customer:string;area:string;address:string;slot:string;status:string;amountPaise:number;paymentStatus:string}
function client(){const u=pocketbase?.authStore.model as {id?:string;role?:string}|null;if(!pocketbase||!pocketbase.authStore.isValid||u?.role!=='mechanic')throw new Error('Mechanic sign-in required.');return pocketbase}
export async function loadMechanicJobs(){return client().send<MechanicJob[]>('/api/fixkaro/mechanic/jobs',{method:'GET'})}
export async function mechanicJobDecision(id:string,decision:'accept'|'reject'){return client().send<{status:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/decision`,{method:'POST',body:{decision}})}
export async function requestArrivalOtp(id:string){return client().send<{status:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/arrival-otp`,{method:'POST',body:{}})}
export async function verifyArrivalOtp(id:string,otp:string){return client().send<{status:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/arrive`,{method:'POST',body:{otp}})}
export async function startMechanicWork(id:string){return client().send<{status:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/work-start`,{method:'POST',body:{}})}
export async function requestJobCompletion(id:string){return client().send<{status:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/completion-request`,{method:'POST',body:{}})}
export async function completeMechanicJob(id:string){return client().send<{status:string;invoiceId:string}>(`/api/fixkaro/mechanic/jobs/${encodeURIComponent(id)}/complete`,{method:'POST',body:{}})}
export async function setMechanicAvailability(isAvailable:boolean){return client().send<{isAvailable:boolean}>('/api/fixkaro/mechanic/availability',{method:'POST',body:{isAvailable}})}
export async function loadMechanicProfile(){return client().send<{fullName:string;phone:string;serviceAreas:string;approvalStatus:string;kycStatus:string;isAvailable:boolean}>('/api/fixkaro/mechanic/profile',{method:'GET'})}
