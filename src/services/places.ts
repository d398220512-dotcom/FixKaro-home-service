// States and districts of India. District list: github.com/KTBsomen/Indian-state-district-json (MIT), spellings tidied.
const raw: Record<string, string> = {
  "Andaman and Nicobar Islands": "Nicobar|North and Middle Andaman|South Andaman",
  "Andhra Pradesh": "Alluri Sitharama Raju|Anakapalli|Ananthapuramu|Annamayya|Bapatla|Chittoor|Dr. B.R. Ambedkar Konaseema|East Godavari|Eluru|Guntur|Kakinada|Krishna|Kurnool|Markapuram|NTR|Nandyal|Palnadu|Parvathipuram Manyam|Polavaram|Prakasam|Sri Potti Sriramulu Nellore|Sri Sathya Sai|Srikakulam|Tirupati|Visakhapatnam|Vizianagaram|West Godavari|Y.S.R. Kadapa",
  "Arunachal Pradesh": "Anjaw|Bichom|Changlang|Dibang Valley|East Kameng|East Siang|Kamle|Keyi Panyor|Kra Daadi|Kurung Kumey|Leparada|Lohit|Longding|Lower Dibang Valley|Lower Siang|Lower Subansiri|Namsai|Pakke Kessang|Papum Pare|Shi Yomi|Siang|Tawang|Tirap|Upper Siang|Upper Subansiri|West Kameng|West Siang",
  "Assam": "Bajali|Baksa|Barpeta|Biswanath|Bongaigaon|Cachar|Charaideo|Chirang|Darrang|Dhemaji|Dhubri|Dibrugarh|Dima Hasao|Goalpara|Golaghat|Hailakandi|Hojai|Jorhat|Kamrup|Kamrup Metro|Karbi Anglong|Kokrajhar|Lakhimpur|Majuli|Morigaon|Nagaon|Nalbari|Sivasagar|Sonitpur|South Salmara Mancachar|Sribhumi|Tamulpur|Tinsukia|Udalguri|West Karbi Anglong",
  "Bihar": "Araria|Arwal|Aurangabad|Banka|Begusarai|Bhagalpur|Bhojpur|Buxar|Darbhanga|East Champaran (Purbi)|Gaya|Gopalganj|Jamui|Jehanabad|Kaimur (Bhabua)|Katihar|Khagaria|Kishanganj|Lakhisarai|Madhepura|Madhubani|Munger|Muzaffarpur|Nalanda|Nawada|Patna|Purnia|Rohtas|Saharsa|Samastipur|Saran|Sheikhpura|Sheohar|Sitamarhi|Siwan|Supaul|Vaishali|West Champaran (Pashchim)",
  "Chandigarh": "Chandigarh",
  "Chhattisgarh": "Balod|Balodabazar-Bhatapara|Balrampur-Ramanujganj|Bastar|Bemetara|Bijapur|Bilaspur|Dakshin Bastar Dantewada|Dhamtari|Durg|Gariyaband|Gaurela-Pendra-Marwahi|Janjgir-Champa|Jashpur|Kabeerdham|Khairagarh-Chhuikhadan-Gandai|Kondagaon|Korba|Korea|Mahasamund|Manendragarh-Chirmiri-Bharatpur|Mohla-Manpur-Ambagarh Chouki|Mungeli|Narayanpur|Raigarh|Raipur|Rajnandgaon|Sakti|Sarangarh-Bilaigarh|Sukma|Surajpur|Surguja|Uttar Bastar Kanker",
  "Dadra and Nagar Haveli and Daman and Diu": "Dadra and Nagar Haveli|Daman|Diu",
  "Delhi": "Central Delhi|Central North Delhi|East Delhi|New Delhi|North Delhi|North East Delhi|North West Delhi|Old Delhi|Outer North Delhi|South Delhi|South East Delhi|South West Delhi|West Delhi",
  "Goa": "Kushavati|North Goa|South Goa",
  "Gujarat": "Ahmedabad|Amreli|Anand|Arvalli|Banas Kantha|Bharuch|Bhavnagar|Botad|Chhotaudepur|Dahod|Dangs|Devbhumi Dwarka|Gandhinagar|Gir Somnath|Jamnagar|Junagadh|Kachchh|Kheda|Mahesana|Mahisagar|Morbi|Narmada|Navsari|Panch Mahals|Patan|Porbandar|Rajkot|Sabar Kantha|Surat|Surendranagar|Tapi|Vadodara|Valsad|Vav-Tharad",
  "Haryana": "Ambala|Bhiwani|Charkhi Dadri|Faridabad|Fatehabad|Gurugram|Hansi|Hisar|Jhajjar|Jind|Kaithal|Karnal|Kurukshetra|Mahendragarh|Nuh|Palwal|Panchkula|Panipat|Rewari|Rohtak|Sirsa|Sonipat|Yamunanagar",
  "Himachal Pradesh": "Bilaspur|Chamba|Hamirpur|Kangra|Kinnaur|Kullu|Lahaul and Spiti|Mandi|Shimla|Sirmaur|Solan|Una",
  "Jammu and Kashmir": "Anantnag|Bandipora|Baramulla|Budgam|Doda|Ganderbal|Jammu|Kathua|Kishtwar|Kulgam|Kupwara|Poonch|Pulwama|Rajouri|Ramban|Reasi|Samba|Shopian|Srinagar|Udhampur",
  "Jharkhand": "Bokaro|Chatra|Deoghar|Dhanbad|Dumka|East Singhbhum|Garhwa|Giridih|Godda|Gumla|Hazaribagh|Jamtara|Khunti|Koderma|Latehar|Lohardaga|Pakur|Palamu|Ramgarh|Ranchi|Sahebganj|Saraikela Kharsawan|Simdega|West Singhbhum",
  "Karnataka": "Bagalkote|Ballari|Belagavi|Bengaluru Rural|Bengaluru South|Bengaluru Urban|Bidar|Chamarajanagar|Chikkaballapura|Chikkamagaluru|Chitradurga|Dakshina Kannada|Davanagere|Dharwad|Gadag|Hassan|Haveri|Kalaburagi|Kodagu|Kolar|Koppal|Mandya|Mysuru|Raichur|Shivamogga|Tumakuru|Udupi|Uttara Kannada|Vijayanagara|Vijayapura|Yadgir",
  "Kerala": "Alappuzha|Ernakulam|Idukki|Kannur|Kasaragod|Kollam|Kottayam|Kozhikode|Malappuram|Palakkad|Pathanamthitta|Thiruvananthapuram|Thrissur|Wayanad",
  "Ladakh": "Kargil|Leh Ladakh",
  "Lakshadweep": "Lakshadweep",
  "Madhya Pradesh": "Agar-Malwa|Alirajpur|Anuppur|Ashoknagar|Balaghat|Barwani|Betul|Bhind|Bhopal|Burhanpur|Chhatarpur|Chhindwara|Damoh|Datia|Dewas|Dhar|Dindori|Guna|Gwalior|Harda|Indore|Jabalpur|Jhabua|Katni|Khandwa (East Nimar)|Khargone (West Nimar)|Maihar|Mandla|Mandsaur|Mauganj|Morena|Narmadapuram|Narsimhapur|Neemuch|Niwari|Pandhurna|Panna|Raisen|Rajgarh|Ratlam|Rewa|Sagar|Satna|Sehore|Seoni|Shahdol|Shajapur|Sheopur|Shivpuri|Sidhi|Singrauli|Tikamgarh|Ujjain|Umaria|Vidisha",
  "Maharashtra": "Ahilyanagar|Akola|Amravati|Beed|Bhandara|Buldhana|Chandrapur|Chhatrapati Sambhajinagar (Aurangabad)|Dharashiv|Dhule|Gadchiroli|Gondia|Hingoli|Jalgaon|Jalna|Kolhapur|Latur|Mumbai|Mumbai Suburban|Nagpur|Nanded|Nandurbar|Nashik|Palghar|Parbhani|Pune|Raigad|Ratnagiri|Sangli|Satara|Sindhudurg|Solapur|Thane|Wardha|Washim|Yavatmal",
  "Manipur": "Bishnupur|Chandel|Churachandpur|Imphal East|Imphal West|Jiribam|Kakching|Kamjong|Kangpokpi|Noney|Pherzawl|Senapati|Tamenglong|Tengnoupal|Thoubal|Ukhrul",
  "Meghalaya": "East Garo Hills|East Jaintia Hills|East Khasi Hills|Eastern West Khasi Hills|North Garo Hills|Ri Bhoi|South Garo Hills|South West Garo Hills|South West Khasi Hills|West Garo Hills|West Jaintia Hills|West Khasi Hills",
  "Mizoram": "Aizawl|Champhai|Hnahthial|Khawzawl|Kolasib|Lawngtlai|Lunglei|Mamit|Saitual|Serchhip|Siaha",
  "Nagaland": "Chumoukedima|Dimapur|Kiphire|Kohima|Longleng|Meluri|Mokokchung|Mon|Niuland|Noklak|Peren|Phek|Shamator|Tseminyu|Tuensang|Wokha|Zunheboto",
  "Odisha": "Angul|Balangir|Balasore|Bargarh|Bhadrak|Boudh|Cuttack|Deogarh|Dhenkanal|Gajapati|Ganjam|Jagatsinghpur|Jajpur|Jharsuguda|Kalahandi|Kandhamal|Kendrapada|Kendujhar|Khordha|Koraput|Malkangiri|Mayurbhanj|Nabarangpur|Nayagarh|Nuapada|Puri|Rayagada|Sambalpur|Subarnapur|Sundargarh",
  "Puducherry": "Karaikal|Puducherry",
  "Punjab": "Amritsar|Barnala|Bathinda|Faridkot|Fatehgarh Sahib|Fazilka|Ferozepur|Gurdaspur|Hoshiarpur|Jalandhar|Kapurthala|Ludhiana|Malerkotla|Mansa|Moga|Mohali (S.A.S. Nagar)|Pathankot|Patiala|Rupnagar|Sangrur|Shahid Bhagat Singh Nagar|Sri Muktsar Sahib|Tarn Taran",
  "Rajasthan": "Ajmer|Alwar|Balotra|Banswara|Baran|Barmer|Beawar|Bharatpur|Bhilwara|Bikaner|Bundi|Chittorgarh|Churu|Dausa|Deeg|Dholpur|Didwana-Kuchaman|Dungarpur|Ganganagar|Hanumangarh|Jaipur|Jaisalmer|Jalore|Jhalawar|Jhunjhunu|Jodhpur|Karauli|Khairthal-Tijara|Kota|Kotputli-Behror|Nagaur|Pali|Phalodi|Pratapgarh|Rajsamand|Salumbar|Sawai Madhopur|Sikar|Sirohi|Tonk|Udaipur",
  "Sikkim": "Gangtok|Gyalshing|Mangan|Namchi|Pakyong|Soreng",
  "Tamil Nadu": "Ariyalur|Chengalpattu|Chennai|Coimbatore|Cuddalore|Dharmapuri|Dindigul|Erode|Kallakurichi|Kancheepuram|Kanniyakumari|Karur|Krishnagiri|Madurai|Mayiladuthurai|Nagapattinam|Namakkal|Perambalur|Pudukkottai|Ramanathapuram|Ranipet|Salem|Sivaganga|Tenkasi|Thanjavur|The Nilgiris|Theni|Thiruvallur|Thiruvarur|Thoothukkudi|Tiruchirappalli|Tirunelveli|Tirupathur|Tiruppur|Tiruvannamalai|Vellore|Viluppuram|Virudhunagar",
  "Telangana": "Adilabad|Bhadradri Kothagudem|Hanumakonda|Hyderabad|Jagitial|Jangaon|Jayashankar Bhupalapally|Jogulamba Gadwal|Kamareddy|Karimnagar|Khammam|Kumuram Bheem Asifabad|Mahabubabad|Mahabubnagar|Mancherial|Medak|Medchal Malkajgiri|Mulugu|Nagarkurnool|Nalgonda|Narayanpet|Nirmal|Nizamabad|Peddapalli|Rajanna Sircilla|Ranga Reddy|Sangareddy|Siddipet|Suryapet|Vikarabad|Wanaparthy|Warangal|Yadadri Bhuvanagiri",
  "Tripura": "Dhalai|Gomati|Khowai|North Tripura|Sepahijala|South Tripura|Unakoti|West Tripura",
  "Uttar Pradesh": "Agra|Aligarh|Ambedkar Nagar|Amethi|Amroha|Auraiya|Ayodhya|Azamgarh|Baghpat|Bahraich|Ballia|Balrampur|Banda|Bara Banki|Bareilly|Basti|Bhadohi|Bijnor|Budaun|Bulandshahr|Chandauli|Chitrakoot|Deoria|Etah|Etawah|Farrukhabad|Fatehpur|Firozabad|Gautam Buddha Nagar (Noida)|Ghaziabad|Ghazipur|Gonda|Gorakhpur|Hamirpur|Hapur|Hardoi|Hathras|Jalaun|Jaunpur|Jhansi|Kannauj|Kanpur Dehat|Kanpur Nagar|Kasganj|Kaushambi|Kushinagar|Lakhimpur Kheri|Lalitpur|Lucknow|Mahoba|Mahrajganj|Mainpuri|Mathura|Mau|Meerut|Mirzapur|Moradabad|Muzaffarnagar|Pilibhit|Pratapgarh|Prayagraj|Rae Bareli|Rampur|Saharanpur|Sambhal|Sant Kabir Nagar|Shahjahanpur|Shamli|Shrawasti|Siddharthnagar|Sitapur|Sonbhadra|Sultanpur|Unnao|Varanasi",
  "Uttarakhand": "Almora|Bageshwar|Chamoli|Champawat|Dehradun|Haridwar|Nainital|Pauri Garhwal|Pithoragarh|Rudraprayag|Tehri Garhwal|Udham Singh Nagar|Uttarkashi",
  "West Bengal": "Alipurduar|Bankura|Birbhum|Cooch Behar|Dakshin Dinajpur|Darjeeling|Hooghly|Howrah|Jalpaiguri|Jhargram|Kalimpong|Kolkata|Malda|Murshidabad|Nadia|North 24 Parganas|Paschim Bardhaman|Paschim Medinipur|Purba Bardhaman|Purba Medinipur|Purulia|South 24 Parganas|Uttar Dinajpur"
}

export type Place = { state: string; district: string; town: string }
export const states = Object.keys(raw)
export const districtsOf = (state: string) => raw[state]?.split('|') ?? []

/** "Rampur, Zila Patna", or only the name when the town and district are the same. */
export const townText = (p: Place) => p.town.trim().toLowerCase() === p.district.toLowerCase() ? p.district : p.town.trim() + ', Zila ' + p.district

/** Reads back "Rampur, Zila Patna, Bihar" and the older "Hyderabad, Telangana". */
export function parsePlace(text: string): Place {
  const parts = text.split(',').map(s => s.trim()).filter(Boolean)
  const state = states.includes(parts[parts.length - 1]) ? parts.pop()! : ''
  const last = parts[parts.length - 1] ?? ''
  const named = last.startsWith('Zila ')
  const district = districtsOf(state).find(d => d === (named ? last.slice(5) : last)) ?? ''
  return { state, district, town: (named ? parts.slice(0, -1) : parts).join(', ') }
}

export type SavedAddress = { line: string; place: Place; pincode: string }
/** Takes apart the address of an earlier booking, "45 Lake Road, Rampur, Zila Patna, Bihar - 800001". Null if it is not in that form. */
export function parseAddress(text = ''): SavedAddress | null {
  const m = text.match(/^([\s\S]+) - (\d{6})$/)
  const parts = (m?.[1] ?? '').split(',').map(s => s.trim()).filter(Boolean)
  const size = parts[parts.length - 2]?.startsWith('Zila ') ? 3 : 2
  const place = parsePlace(parts.slice(-size).join(', ')), line = parts.slice(0, -size).join(', ')
  return m && line && place.state && place.district && place.town ? { line, place, pincode: m[2] } : null
}
