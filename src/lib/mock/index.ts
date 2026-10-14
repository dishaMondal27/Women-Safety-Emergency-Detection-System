export interface Guardian {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  avatar: string;
  status: "available" | "watching" | "offline";
  statusText: string;
  battery: number;
  distance: string;
  streamReady: boolean;
  priority: number;
  autoCallSos: boolean;
  silentMic: boolean;
  liveGps: boolean;
  consentStatus?: "pending" | "verified" | "declined" | "opted_out";
  consentToken?: string | null;
}

export interface SafeHaven {
  id: string;
  name: string;
  type: "police" | "hospital" | "pharmacy" | "metro";
  distance: string;
  address: string;
  is24x7: boolean;
  verified: boolean;
  lat: number;
  lng: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: "alert" | "checkin" | "circle" | "system";
  unread: boolean;
}

export interface HistoryIncident {
  id: string;
  title: string;
  date: string;
  resolvedAt: string;
  status: "resolved" | "tested" | "false_alarm";
  type: "Manual SOS" | "Voice Detection" | "Fall Detection" | "Routine Test";
  guardiansAlerted: number;
  location: string;
}

export const MOCK_GUARDIANS: Guardian[] = [
  {
    id: "g-1",
    name: "Mom",
    relationship: "Mother",
    phone: "+91 98765 43210",
    avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80",
    status: "watching",
    statusText: "Watching",
    battery: 98,
    distance: "3.4 km away",
    streamReady: true,
    priority: 1,
    autoCallSos: true,
    silentMic: true,
    liveGps: true,
  },
  {
    id: "g-2",
    name: "Priya Sharma",
    relationship: "Sister",
    phone: "+91 98765 12345",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    status: "available",
    statusText: "1.2 km away",
    battery: 92,
    distance: "1.2 km away",
    streamReady: true,
    priority: 2,
    autoCallSos: true,
    silentMic: true,
    liveGps: true,
  },
  {
    id: "g-3",
    name: "Rohan V.",
    relationship: "Partner",
    phone: "+91 98111 22334",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    status: "available",
    statusText: "Connected",
    battery: 76,
    distance: "5.1 km away",
    streamReady: false,
    priority: 3,
    autoCallSos: true,
    silentMic: false,
    liveGps: true,
  },
  {
    id: "g-4",
    name: "Diya (Sis)",
    relationship: "Sister",
    phone: "+91 98222 55667",
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80",
    status: "available",
    statusText: "Battery 92%",
    battery: 92,
    distance: "800m away",
    streamReady: true,
    priority: 4,
    autoCallSos: false,
    silentMic: true,
    liveGps: true,
  },
];

export const MOCK_SAFE_HAVENS: SafeHaven[] = [
  {
    id: "sh-1",
    name: "Metro Security Post & Women Helpdesk",
    type: "metro",
    distance: "140m",
    address: "Gate 2, Connaught Place Metro Station",
    is24x7: true,
    verified: true,
    lat: 28.6328,
    lng: 77.2197,
  },
  {
    id: "sh-2",
    name: "Apollo 24/7 Women-Care Pharmacy",
    type: "pharmacy",
    distance: "290m",
    address: "Block B, Inner Circle",
    is24x7: true,
    verified: true,
    lat: 28.6315,
    lng: 77.2185,
  },
  {
    id: "sh-3",
    name: "Connaught Place Police Station (Mahila Helpdesk)",
    type: "police",
    distance: "1.4km",
    address: "Baba Kharak Singh Rd",
    is24x7: true,
    verified: true,
    lat: 28.6289,
    lng: 77.2144,
  },
  {
    id: "sh-4",
    name: "Dr. Ram Manohar Lohia Hospital Emergency",
    type: "hospital",
    distance: "2.1km",
    address: "Baba Kharak Singh Marg",
    is24x7: true,
    verified: true,
    lat: 28.6241,
    lng: 77.2033,
  },
];

export const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Safe Commute Complete",
    message: "You arrived safely at Green Park. Escort closed.",
    time: "25m ago",
    type: "checkin",
    unread: true,
  },
  {
    id: "notif-2",
    title: "Priya joined your Guardian Circle",
    message: "Live telemetry permissions granted successfully.",
    time: "2h ago",
    type: "circle",
    unread: true,
  },
  {
    id: "notif-3",
    title: "Weekly Safety Telemetry Check",
    message: "Hardware sensors & mic fall detection calibrated.",
    time: "Yesterday",
    type: "system",
    unread: false,
  },
];

export const MOCK_HISTORY: HistoryIncident[] = [
  {
    id: "inc-1",
    title: "Evening Commute Safe Escort",
    date: "Sep 28, 2026 • 21:40",
    resolvedAt: "22:15 (Safe Pin Entered)",
    status: "resolved",
    type: "Routine Test",
    guardiansAlerted: 4,
    location: "Connaught Place to Green Park",
  },
  {
    id: "inc-2",
    title: "Hold-to-Confirm SOS Test",
    date: "Sep 25, 2026 • 18:12",
    resolvedAt: "18:13 (User Cancelled in 5s)",
    status: "false_alarm",
    type: "Manual SOS",
    guardiansAlerted: 4,
    location: "Indiranagar, 100ft Road",
  },
  {
    id: "inc-3",
    title: "Voice Hotword Trigger ('Bachao')",
    date: "Sep 20, 2026 • 23:05",
    resolvedAt: "23:06 (Cancelled with PIN)",
    status: "tested",
    type: "Voice Detection",
    guardiansAlerted: 4,
    location: "Cyber Hub, Gurugram",
  },
];

export const MOCK_SAFETY_TIPS = [
  {
    id: "tip-1",
    category: "Solo Transit",
    title: "Sharing live cab rides discretionally",
    summary: "Always check driver rating and keep one ear free to maintain situational alertness.",
    readTime: "2 min read",
    highlight: "Essential",
  },
  {
    id: "tip-2",
    category: "Public Spaces",
    title: "Locating 24/7 Verified Safe Havens",
    summary: "How to identify participating 24/7 pharmacies and metro security helpdesks in Delhi NCR.",
    readTime: "3 min read",
    highlight: "New",
  },
  {
    id: "tip-3",
    category: "Digital Privacy",
    title: "Zero-spyware guardian links explained",
    summary: "Your location is only broadcast when you activate Escort or SOS, protected by AES-256 tokens.",
    readTime: "4 min read",
    highlight: "Security",
  },
];
