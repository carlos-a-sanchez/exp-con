export interface NavDestination {
  key: string
  label: string
  icon: string
  to: string
}

export const destinations: NavDestination[] = [
  { key: 'dashboard', label: 'Dashboard', icon: 'mdi-view-dashboard', to: '/dashboard' },
  { key: 'scan', label: 'Scan Ticket', icon: 'mdi-camera', to: '/scan' },
  { key: 'cards', label: 'Cards', icon: 'mdi-credit-card', to: '/cards' },
  { key: 'budgets', label: 'Budgets', icon: 'mdi-wallet', to: '/budgets' },
]
