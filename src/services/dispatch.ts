import {pocketbase} from '../lib/pocketbase'
function owner(){const u=pocketbase?.authStore.model as {role?:string}|null;if(!pocketbase||!pocketbase.authStore.isValid||u?.role!=='owner')throw new Error('Owner sign-in required.');return pocketbase}
export type DispatchBooking={id:string;bookingCode:string;serviceId:string;scheduledAt:string;status:string;customerId:string;amountPaise:number}
export type AvailableMechanic={id:string;profileId:string;name:string;serviceAreas:string}
export async function loadDispatchQueue(){return owner().send<DispatchBooking[]>('/api/fixkaro/owner/dispatch-queue',{method:'GET'})}
export async function loadAvailableMechanics(){return owner().send<AvailableMechanic[]>('/api/fixkaro/owner/available-mechanics',{method:'GET'})}
export async function assignBookingMechanic(bookingId:string,mechanicId:string){return owner().send<{status:string}>(`/api/fixkaro/bookings/${encodeURIComponent(bookingId)}/assign`,{method:'POST',body:{mechanicId}})}
