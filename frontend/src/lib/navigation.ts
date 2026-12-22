import { LayoutDashboard, UsersRound, ClipboardList, MessageSquareText, ChartNoAxesCombined, Settings2, LogOut } from 'lucide-react';

export const navigation = [
  { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { label: 'Students', href: '/students', icon: UsersRound },
  { label: 'Attendance Records', href: '/attendance-records', icon: ClipboardList },
  { label: 'SMS Notifications', href: '/sms-notifications', icon: MessageSquareText },
  { label: 'Reports', href: '/reports', icon: ChartNoAxesCombined },
  { label: 'Settings', href: '/settings', icon: Settings2 },
];
export const logoutItem = { label: 'Logout', href: '/login', icon: LogOut };
