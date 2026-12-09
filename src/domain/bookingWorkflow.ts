export type BookingStatus='requested'|'assigned'|'accepted'|'on_the_way'|'arrived'|'work_started'|'extra_work_pending'|'completion_pending'|'completed'|'cancelled'|'disputed'
export type BookingEvent={status:BookingStatus;at:string;actorId:string;note?:string}
export type BookingRecord={id:string;customerId:string;mechanicId?:string;serviceId:string;scheduledAt:string;addressId:string;status:BookingStatus;arrivalOtpVerifiedAt?:string;completionOtpVerifiedAt?:string;events:BookingEvent[]}
const transitions:Record<BookingStatus,BookingStatus[]>={requested:['assigned','cancelled'],assigned:['accepted','cancelled'],accepted:['on_the_way','cancelled'],on_the_way:['arrived','cancelled'],arrived:['work_started','cancelled'],work_started:['extra_work_pending','completion_pending','disputed'],extra_work_pending:['work_started','completion_pending','disputed'],completion_pending:['completed','disputed'],completed:[],cancelled:[],disputed:['work_started','completion_pending','cancelled']}
export function canTransition(from:BookingStatus,to:BookingStatus){return transitions[from].includes(to)}
export async function transitionBooking(input:{booking:BookingRecord;to:BookingStatus;actorId:string;now?:Date;verifyArrivalOtp?:(bookingId:string,code:string)=>Promise<boolean>;arrivalOtp?:string;verifyCompletionOtp?:(bookingId:string,code:string)=>Promise<boolean>;completionOtp?:string;note?:string}):Promise<BookingRecord>{
 const {booking,to,actorId}=input
 if(!canTransition(booking.status,to))throw new Error(`Invalid booking transition: ${booking.status} → ${to}`)
 if(to==='arrived'){
  if(!input.arrivalOtp||!input.verifyArrivalOtp||!(await input.verifyArrivalOtp(booking.id,input.arrivalOtp)))throw new Error('Arrival OTP must be verified by the trusted server before arrival is confirmed.')
 }
 if(to==='completed'){
  if(!input.completionOtp||!input.verifyCompletionOtp||!(await input.verifyCompletionOtp(booking.id,input.completionOtp)))throw new Error('Completion OTP must be verified by the trusted server before completion.')
 }
 const now=(input.now??new Date()).toISOString()
 return {...booking,status:to,arrivalOtpVerifiedAt:to==='arrived'?now:booking.arrivalOtpVerifiedAt,completionOtpVerifiedAt:to==='completed'?now:booking.completionOtpVerifiedAt,events:[...booking.events,{status:to,at:now,actorId,note:input.note}]}
}
export function assertExtraWorkApproval(approved:boolean){if(!approved)throw new Error('Customer approval is required before extra work can be added.')}
