import { ArrowLeft } from 'lucide-react'
import './LegalPage.css'

/** The registered business behind FixKaro, as on its PAN or registration. An empty line is not shown. */
const business = { legalName: '', address: '' }
const EMAIL = 'support@fixkaro.store', PHONE = '+91 9570159633', UPDATED = '2 January 2027'

type Part = [heading: string, lines: string[]]
const pages: Record<string, { title: string; intro: string; parts: Part[] }> = {
  contact: {
    title: 'Contact Us', intro: 'Questions about a booking, a payment or a partner? Write to us or message us on WhatsApp.',
    parts: [['What to send', ['Your booking number, if you have one.', 'The phone number used for the booking.', 'A short note on the problem, with a photo if it helps.', 'Never send your password, OTP or UPI PIN. FixKaro will not ask for them.']]],
  },
  terms: {
    title: 'Terms and Conditions', intro: 'These terms apply when you use fixkaro.store to book a home service.',
    parts: [
      ['What FixKaro does', ['FixKaro lets you book home repair, cleaning and maintenance services. The work is done at your address by an independent service partner.', 'FixKaro checks a partner’s documents before approving them.']],
      ['Booking', ['Give your correct name, phone number and address.', 'A booking is a request until a partner is assigned. If no partner is available we may change the time with you or cancel the booking.', 'You get a PIN for the visit. Share it only when the partner has reached your home.']],
      ['Prices', ['All prices are in Indian Rupees (₹) and cover only the work listed on the service.', 'Spare parts, material and extra work cost more, and are added only after you agree.', 'For services marked as visit only, the price is for the visit. The work is quoted after it.']],
      ['Payment', ['You pay after the work is done, by UPI or cash. We do not take an advance.', 'Pay only the amount shown in your booking, plus anything extra you agreed to.']],
      ['Your part', ['An adult should be at home during the visit.', 'Keep the work area safe and tell the partner about hidden wires, pipes or earlier damage.', 'Check the work before you pay, and tell us about a problem as soon as you can.']],
      ['Not allowed', ['False bookings, abuse of partners or customers, and misuse of the website. We may close such an account.']],
      ['Law', ['These terms follow the laws of India. Nothing here takes away your rights as a consumer.']],
    ],
  },
  refund: {
    title: 'Refund and Cancellation Policy', intro: 'You pay only after the work is done, so most cancellations need no refund.',
    parts: [
      ['Cancelling a booking', ['You can cancel free of charge from My Bookings until the partner reaches your home.', 'After the partner has arrived, message us on WhatsApp to cancel.', 'If FixKaro cancels your booking, you pay nothing.']],
      ['When you get a refund', ['You were charged twice, or more than the agreed amount.', 'You paid for work that was not done.', 'If the work was not done properly, tell us first. We will look into it and arrange a correction or a refund, depending on what we find.']],
      ['How to ask', ['Email or WhatsApp us with your booking number and proof of payment.', 'Once we approve a refund, we send it within 7 working days to the UPI ID or bank account you paid from. Your bank may take a little longer to show it. Cash payments are refunded by UPI.']],
      ['What is not refunded', ['Work that was completed as agreed, and parts already fitted with your approval, unless they are faulty.', 'The visit charge, when the visit was made.']],
    ],
  },
  privacy: {
    title: 'Privacy Policy', intro: 'What FixKaro collects, why, and who can see it.',
    parts: [
      ['What we collect', ['Customers: name, email, phone number, address and booking details.', 'Service partners: name, contact details, work details and an identity document.', 'We do not store card numbers, bank passwords or UPI PINs.']],
      ['Why', ['To create your account, arrange the visit, keep payment records, send booking emails and answer you.']],
      ['Who can see it', ['The partner assigned to your booking sees what is needed for the visit, such as your name, phone number and address.', 'Companies that run our hosting, email and payments handle data for us.', 'We do not sell your data. We share it with authorities only when the law requires it.']],
      ['Your choices', ['Write to us to see, correct or delete your data. We may keep records that the law requires, such as payment records.']],
    ],
  },
}
const names: [string, string][] = [['contact', 'Contact Us'], ['terms', 'Terms and Conditions'], ['refund', 'Refund and Cancellation'], ['privacy', 'Privacy Policy']]

export const legalSlug = (path: string) => path.match(/^\/(contact|terms|refund|privacy)\/?$/)?.[1] ?? ''

export default function LegalPage({ slug }: { slug: string }) {
  const page = pages[slug]
  return <div className="lg"><header><a href="/"><ArrowLeft size={20} /> FixKaro</a></header>
    <main><h1>{page.title}</h1><p>{page.intro}</p>
      {page.parts.map(([heading, lines]) => <section key={heading}><h2>{heading}</h2><ul>{lines.map(l => <li key={l}>{l}</li>)}</ul></section>)}
      <section><h2>{slug === 'contact' ? 'Reach us' : 'Contact'}</h2><ul className="lg-contact">
        {business.legalName && <li>FixKaro is run by <b>{business.legalName}</b></li>}{business.address && <li>{business.address}</li>}
        <li>Email: <a href={'mailto:' + EMAIL}>{EMAIL}</a></li><li>Phone and WhatsApp: <a href={'tel:' + PHONE.replace(/\s/g, '')}>{PHONE}</a></li></ul></section>
      {slug !== 'contact' && <small>Last updated: {UPDATED}</small>}</main>
    <footer><LegalLinks /></footer></div>
}
export function LegalLinks() { return <nav className="lg-links" aria-label="Policies">{names.map(([s, n]) => <a key={s} href={'/' + s}>{n}</a>)}</nav> }
