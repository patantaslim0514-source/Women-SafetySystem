'use strict';

const EMERGENCY_HELPLINES = [
  { id: 'h1', name: 'National Emergency', number: '112', category: 'All Emergencies', available: '24x7' },
  { id: 'h2', name: 'Women Helpline', number: '181', category: 'Women Safety', available: '24x7' },
  { id: 'h3', name: 'Women Police Helpline', number: '1091', category: 'Police', available: '24x7' },
  { id: 'h4', name: 'Police Control Room', number: '100', category: 'Police', available: '24x7' },
  { id: 'h5', name: 'Ambulance / Medical', number: '108', category: 'Medical', available: '24x7' },
  { id: 'h6', name: 'Cyber Crime Helpline', number: '1930', category: 'Cyber Safety', available: '24x7' }
];

const SAFETY_GUIDANCE = [
  {
    id: 'being-followed',
    title: 'If You Are Being Followed',
    severity: 'high',
    keywords: ['follow', 'followed', 'following', 'chase', 'chasing', 'stalk', 'stalking', 'behind me', 'someone behind', 'venakala'],
    summary: 'Immediate steps to verify, avoid isolation, and reach a safe public space.',
    steps: [
      'Stay calm and do not head straight home so you do not reveal your residence.',
      'Cross the street or change direction twice to confirm whether you are intentionally being followed.',
      'Move immediately toward a well-lit, crowded public area (open shop, pharmacy, police post, or transit hub).',
      'Trigger the one-touch SOS button to share your live GPS location with trusted contacts.',
      'Call a trusted contact or use the Fake-Call feature while walking briskly so you appear connected.',
      'If approached or cornered, trigger the Loud Alarm and shout clear commands like "Stay back! Call the police!" to attract attention.'
    ]
  },
  {
    id: 'traveling-alone',
    title: 'Traveling Alone (Night / Cab / Transit)',
    severity: 'medium',
    keywords: ['alone', 'cab', 'taxi', 'auto', 'uber', 'ola', 'bus', 'driver', 'route', 'night', 'travel', 'traveling', 'wrong way'],
    summary: 'Precautions and actions during solo commutes in cabs, autos, buses, or on foot.',
    steps: [
      'Before boarding, verify the vehicle number plate and share your live GPS tracking link with a trusted contact.',
      'Sit in the back seat behind the driver or near the aisle/exit in public transport.',
      'Keep your phone navigation active to monitor whether the driver stays on the expected route.',
      'Keep emergency contacts and SOS ready on screen; avoid falling asleep or wearing noise-canceling headphones.',
      'If the route deviates unexpectedly, immediately alert a trusted contact on speakerphone and prepare to exit at a populated stop.'
    ]
  },
  {
    id: 'feeling-threatened',
    title: 'Feeling Threatened or Uncomfortable',
    severity: 'high',
    keywords: ['help', 'danger', 'dangerous', 'threat', 'threatened', 'scared', 'afraid', 'unsafe', 'attack', 'harass', 'grab', 'panic', 'emergency', 'bachao', 'kapadandi'],
    summary: 'Quick de-escalation, boundary setting, and rapid exit strategies.',
    steps: [
      'Trust your instincts immediately — do not worry about appearing polite if you feel unsafe.',
      'Create physical distance and position yourself near an exit, security desk, or group of people.',
      'Use the Fake-Call feature with a short timer to create a natural reason to step away.',
      'Press SOS to transmit your coordinates and alert your emergency contacts silently or visibly.',
      'If threatened physically, activate the Loud Alarm, aim for sensitive targets only to break free, and run toward safety.'
    ]
  },
  {
    id: 'unfamiliar-places',
    title: 'In Unfamiliar Places',
    severity: 'medium',
    keywords: ['lost', 'unfamiliar', 'unknown', 'stranger', 'dark', 'isolated', 'empty', 'new place', 'where am i'],
    summary: 'Staying oriented, visible, and connected in a new city or neighborhood.',
    steps: [
      'Pre-check landmarks, police stations, hospitals, and verified transit options around your destination.',
      'Keep live GPS tracking active and verify your phone battery is above 20% or carry a power bank.',
      'Walk confidently on main, well-lit streets rather than shortcuts, alleys, or isolated paths.',
      'Avoid sharing real-time location publicly on social media; share live location only with authorized contacts.',
      'Save local emergency numbers and keep your medical/emergency profile updated inside the app.'
    ]
  }
];

const AWARENESS_TIPS = [
  {
    id: 'tip-1',
    category: 'Safe-Travel Practices',
    title: 'Share Live Location Before Solo Trips',
    description: 'Always start GPS tracking and share your tracking link with a family member or trusted friend before late-evening commutes.'
  },
  {
    id: 'tip-2',
    category: 'Self-Protection Awareness',
    title: 'Use Voice, Distance, and Everyday Items',
    description: 'Maintain an arm-length personal boundary, project a firm voice, and keep everyday items like keys, a whistle, or a flashlight accessible.'
  },
  {
    id: 'tip-3',
    category: 'Emergency Preparedness',
    title: 'Keep Speed-Dial & SOS Ready',
    description: 'Verify your trusted contacts list regularly and enable lock-screen emergency info so responders know who to reach.'
  },
  {
    id: 'tip-4',
    category: 'Digital & Situational Safety',
    title: 'Verify Ride Details & Stay Observant',
    description: 'Cross-check driver name, photo, and license plate before entering any cab. Stay alert in parking lots, elevators, and stairwells.'
  },
  {
    id: 'tip-5',
    category: 'Community Support',
    title: 'Identify Safe Zones Along Your Route',
    description: 'Note 24-hour pharmacies, hospitals, fuel stations, and police booths along your daily commute routes.'
  }
];

const PREPAREDNESS_CHECKLIST = [
  { id: 'prep-1', text: 'Profile updated with emergency medical & safe address notes' },
  { id: 'prep-2', text: 'At least 2 trusted emergency contacts added and verified' },
  { id: 'prep-3', text: 'GPS / Location permission tested on device' },
  { id: 'prep-4', text: 'Tested SOS alert and live location sharing link' },
  { id: 'prep-5', text: 'Reviewed step-by-step instructions for high-risk situations' },
  { id: 'prep-6', text: 'Tested loud panic alarm and fake-call timer' }
];

module.exports = {
  EMERGENCY_HELPLINES,
  SAFETY_GUIDANCE,
  AWARENESS_TIPS,
  PREPAREDNESS_CHECKLIST
};
