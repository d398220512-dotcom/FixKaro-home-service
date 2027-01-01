export type Lang = 'en' | 'hi'
const en = {
  tagline: 'Your Home, Our Care', search: 'Search services (e.g. AC Repair, Plumbing...)', login: 'Login / Sign Up', bookings: 'My Bookings', all: 'All Services', home: 'Home', how: 'How It Works', partner: 'Become a Service Partner', business: 'For Business', support: 'WhatsApp Support',
  titleTop: 'Home Services at', titleAccent: 'Your Doorstep', points: ['Verified Service Partners', 'Transparent Pricing', 'On-time Service'], book: 'Book a Service Now', partnerTop: 'Become a', partnerBottom: 'Service Partner',
  benefits: ['Trusted & Verified Service Partners', 'Clear & Fair Pricing', 'On-time Service', 'Dedicated Support', 'Safe & Secure Payments'],
  our: 'Our', services: 'Home Services', range: 'Choose from a wide range of home services', viewAll: 'View All Services', viewLess: 'Show Less', from: 'From', bookOne: 'Book', none: 'No service found. Try another word.',
  works: 'How FixKaro Works?', steps: [['Book a Service', 'Choose service, date & time'], ['Service at Home', 'Verified partner will visit'], ['Pay & Review', 'Pay securely & share your feedback']],
  updates: 'Booking updates', city: 'City', policies: 'Policies', mechanic: 'Mechanic Login', prev: 'Previous services', next: 'More services',
  partnerMessage: 'Hello FixKaro, I want to become a service partner.', businessMessage: 'Hello FixKaro, I need home services for my business.', supportMessage: 'Hello FixKaro, I need help.',
}
const hi: typeof en = {
  tagline: 'आपका घर, हमारी देखभाल', search: 'सर्विस खोजें (जैसे AC Repair, Plumbing...)', login: 'लॉगिन / साइन अप', bookings: 'मेरी बुकिंग', all: 'सभी सर्विस', home: 'होम', how: 'कैसे काम करता है', partner: 'सर्विस पार्टनर बनें', business: 'बिज़नेस के लिए', support: 'WhatsApp सहायता',
  titleTop: 'घर की हर सर्विस', titleAccent: 'आपके दरवाज़े पर', points: ['वेरिफाइड सर्विस पार्टनर', 'साफ़ दाम', 'समय पर सर्विस'], book: 'अभी सर्विस बुक करें', partnerTop: 'बनें हमारे', partnerBottom: 'सर्विस पार्टनर',
  benefits: ['भरोसेमंद और वेरिफाइड पार्टनर', 'साफ़ और सही दाम', 'समय पर सर्विस', 'आपकी मदद के लिए सपोर्ट', 'सुरक्षित पेमेंट'],
  our: 'हमारी', services: 'होम सर्विस', range: 'घर की ज़रूरत की सर्विस चुनें', viewAll: 'सभी सर्विस देखें', viewLess: 'कम दिखाएं', from: 'शुरू', bookOne: 'बुक करें', none: 'कोई सर्विस नहीं मिली। दूसरा शब्द लिखें।',
  works: 'FixKaro कैसे काम करता है?', steps: [['सर्विस बुक करें', 'सर्विस, तारीख और समय चुनें'], ['घर पर सर्विस', 'वेरिफाइड पार्टनर आएगा'], ['पेमेंट और रिव्यू', 'सुरक्षित पेमेंट करें और राय दें']],
  updates: 'बुकिंग अपडेट', city: 'शहर', policies: 'नीतियां', mechanic: 'मैकेनिक लॉगिन', prev: 'पिछली सर्विस', next: 'और सर्विस',
  partnerMessage: 'नमस्ते FixKaro, मुझे सर्विस पार्टनर बनना है।', businessMessage: 'नमस्ते FixKaro, मुझे अपने बिज़नेस के लिए सर्विस चाहिए।', supportMessage: 'नमस्ते FixKaro, मुझे मदद चाहिए।',
}
export const homeText = { en, hi }
