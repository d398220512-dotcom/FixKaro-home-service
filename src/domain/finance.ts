export type MoneyPaise=number
export type Split={gross:MoneyPaise;companyCommission:MoneyPaise;mechanicEarning:MoneyPaise;commissionRateBps:number}
export function calculateCommission(gross:MoneyPaise,commissionRateBps=2000):Split{
 if(!Number.isSafeInteger(gross)||gross<0)throw new Error('Gross amount must be a non-negative integer in paise.')
 if(!Number.isInteger(commissionRateBps)||commissionRateBps<0||commissionRateBps>10000)throw new Error('Commission rate must be between 0 and 10000 basis points.')
 const companyCommission=Math.round(gross*commissionRateBps/10000)
 return {gross,companyCommission,mechanicEarning:gross-companyCommission,commissionRateBps}
}
export type DepositEntry={id:string;mechanicId:string;type:'deposit'|'refund'|'adjustment';amount:MoneyPaise;reason:string;createdAt:string;reference:string}
export function getDepositBalance(entries:DepositEntry[],mechanicId:string){
 return entries.filter(e=>e.mechanicId===mechanicId).reduce((balance,e)=>{
  if(!Number.isSafeInteger(e.amount)||e.amount<0)throw new Error('Deposit ledger entries must use non-negative integer paise.')
  return balance+(e.type==='deposit'?e.amount:e.type==='refund'?-e.amount:e.amount)
 },0)
}
export function validateDepositRefund(balance:MoneyPaise,refund:MoneyPaise){if(!Number.isSafeInteger(refund)||refund<0||refund>balance)throw new Error('Refund cannot exceed the available refundable deposit balance.')}
export const REQUIRED_MECHANIC_DEPOSIT_PAISE=200000
export function formatINR(paise:MoneyPaise){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100)}
