import {
  Snowflake, Refrigerator, WashingMachine, Zap, Droplets, Hammer,
  Paintbrush, Sparkles, Home, type LucideIcon
} from 'lucide-react'

export type ServiceSubcategory = { name: string; startingPrice: number }
export type ServiceCategory = {
  name: string
  detail: string
  startingPrice: number
  icon: LucideIcon
  subcategories: ServiceSubcategory[]
}

export const serviceCatalog: ServiceCategory[] = [
  { name:'AC Repair & Service', detail:'Cooling, installation and repair', startingPrice:199, icon:Snowflake, subcategories:[
    {name:'Split AC General Service',startingPrice:499},{name:'Window AC General Service',startingPrice:449},{name:'AC Jet Wash Service',startingPrice:699},
    {name:'AC Filter Cleaning',startingPrice:199},{name:'AC Coil Cleaning',startingPrice:499},{name:'Outdoor Unit Cleaning',startingPrice:349},
    {name:'Split AC Installation',startingPrice:799},{name:'Window AC Installation',startingPrice:599},{name:'Split AC Uninstallation',startingPrice:499},
    {name:'Window AC Uninstallation',startingPrice:349},{name:'AC Copper Pipe Installation',startingPrice:599},{name:'AC Outdoor Stand Installation',startingPrice:349},
    {name:'AC Gas Refilling',startingPrice:1800},{name:'AC Gas Leakage Repair',startingPrice:699},{name:'AC Cooling Problem',startingPrice:399},
    {name:'AC Pipe Leakage Repair',startingPrice:799},{name:'AC Pressure Checking',startingPrice:249},{name:'AC Temperature Problem',startingPrice:299},
    {name:'AC PCB Repair',startingPrice:999},{name:'AC Compressor Repair',startingPrice:1499},{name:'AC Fan Motor Repair',startingPrice:899},
    {name:'AC Capacitor Replacement',startingPrice:499},{name:'AC Water Leakage Repair',startingPrice:299},{name:'AC Remote Repair',startingPrice:299},
    {name:'AC Wiring Repair',startingPrice:399},{name:'AC Noise Problem',startingPrice:399},{name:'AC Swing Motor Repair',startingPrice:399},
    {name:'AC Sensor Replacement',startingPrice:349},{name:'AC Annual Maintenance',startingPrice:1499},{name:'AC Inspection',startingPrice:249},
    {name:'AC Coil Replacement',startingPrice:1299},{name:'AC Pipe Insulation',startingPrice:299},{name:'AC Stabilizer Installation',startingPrice:249},
    {name:'AC Drain Pipe Cleaning',startingPrice:249}
  ]},
  { name:'Refrigerator Repair',detail:'All major refrigerator brands',startingPrice:249,icon:Refrigerator,subcategories:[
    {name:'Not Cooling',startingPrice:399},{name:'Gas Refill',startingPrice:1499},{name:'Water Leakage',startingPrice:299},
    {name:'Compressor Repair',startingPrice:1299},{name:'Thermostat Repair',startingPrice:499},{name:'Door Seal Replacement',startingPrice:399},
    {name:'Defrost Problem',startingPrice:499},{name:'Noise Problem',startingPrice:299}
  ]},
  { name:'Washing Machine Repair',detail:'Front-load and top-load service',startingPrice:249,icon:WashingMachine,subcategories:[
    {name:'Machine Not Starting',startingPrice:299},{name:'Water Inlet / Drainage',startingPrice:349},{name:'Spin Problem',startingPrice:399},
    {name:'Drum Noise / Vibration',startingPrice:399},{name:'Motor Repair',startingPrice:999},{name:'PCB Repair',startingPrice:999},
    {name:'Installation',startingPrice:499},{name:'Deep Cleaning',startingPrice:599}
  ]},
  { name:'Electrician',detail:'Wiring, switches and fitting',startingPrice:149,icon:Zap,subcategories:[
    {name:'Fan Installation / Repair',startingPrice:199},{name:'Light / LED Installation',startingPrice:149},{name:'Switch / Socket Repair',startingPrice:149},
    {name:'MCB / Fuse Repair',startingPrice:249},{name:'House Wiring',startingPrice:499},{name:'Doorbell Installation',startingPrice:199},
    {name:'Inverter Installation',startingPrice:499},{name:'Short Circuit Inspection',startingPrice:299}
  ]},
  { name:'Plumbing',detail:'Leaks, taps and bathroom fixes',startingPrice:199,icon:Droplets,subcategories:[
    {name:'Tap / Mixer Repair',startingPrice:199},{name:'Pipe Leakage',startingPrice:249},{name:'Drain Blockage',startingPrice:299},
    {name:'Flush Tank Repair',startingPrice:249},{name:'Wash Basin Installation',startingPrice:499},{name:'Bathroom Fitting',startingPrice:399},
    {name:'Water Tank Cleaning',startingPrice:699},{name:'Motor / Pump Repair',startingPrice:499}
  ]},
  { name:'RO & Water Purifier Repair',detail:'Water purifier service and repair',startingPrice:299,icon:Droplets,subcategories:[
    {name:'RO General Service',startingPrice:399},{name:'Filter Replacement',startingPrice:499},{name:'Membrane Replacement',startingPrice:999},
    {name:'Water Leakage',startingPrice:249},{name:'Low Water Flow',startingPrice:299},{name:'Installation / Uninstallation',startingPrice:499},
    {name:'Electrical / Pump Issue',startingPrice:499}
  ]},
  { name:'Carpenter',detail:'Furniture repair and installation',startingPrice:199,icon:Hammer,subcategories:[
    {name:'Furniture Assembly',startingPrice:399},{name:'Door Repair',startingPrice:299},{name:'Hinge / Handle Repair',startingPrice:199},
    {name:'Bed / Wardrobe Repair',startingPrice:399},{name:'Curtain / Shelf Installation',startingPrice:249},{name:'Drawer / Cabinet Repair',startingPrice:299}
  ]},
  { name:'Painting',detail:'Fresh paint and touch-up work',startingPrice:499,icon:Paintbrush,subcategories:[
    {name:'Wall Painting',startingPrice:999},{name:'Single Room Painting',startingPrice:2499},{name:'Touch-up Work',startingPrice:499},
    {name:'Waterproofing',startingPrice:1499},{name:'Texture / Decorative Painting',startingPrice:1999},{name:'Door / Grill Painting',startingPrice:699}
  ]},
  { name:'Home Cleaning',detail:'Kitchen, bathroom and deep clean',startingPrice:399,icon:Sparkles,subcategories:[
    {name:'Full Home Deep Cleaning',startingPrice:2499},{name:'Bathroom Cleaning',startingPrice:399},{name:'Kitchen Cleaning',startingPrice:699},
    {name:'Sofa Cleaning',startingPrice:499},{name:'Mattress Cleaning',startingPrice:399},{name:'Move-in / Move-out Cleaning',startingPrice:2999}
  ]},
  { name:'Other Home Repairs & Maintenance',detail:'Everyday home repair and maintenance',startingPrice:199,icon:Home,subcategories:[
    {name:'Door / Lock Repair',startingPrice:249},{name:'Window Repair',startingPrice:299},{name:'Appliance Installation',startingPrice:399},
    {name:'Curtain / Blind Installation',startingPrice:249},{name:'Minor Civil Repairs',startingPrice:499},{name:'General Handyman Visit',startingPrice:299}
  ]}
]
