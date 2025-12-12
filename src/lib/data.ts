// Seed data for CRM demo

export type UserRole = 'client' | 'retailer' | 'wholesaler';

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: UserRole;
  province: string;
  city: string;
  address: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt: Date | null;
}

export type SubscriptionStatus = 'confirmed' | 'cancelled' | 'pending';

export interface Subscription {
  id: string;
  userId: string;
  status: SubscriptionStatus;
  plan: string;
  startDate: Date;
  endDate: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high';
export type TicketCategory = 'billing' | 'technical' | 'account' | 'general' | 'feature_request';

export interface Ticket {
  id: string;
  userId: string;
  subject: string;
  message: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  sender: string;
  message: string;
  createdAt: Date;
}

export interface ActivityLog {
  id: string;
  entityType: 'subscription' | 'ticket' | 'user';
  entityId: string;
  action: string;
  admin: string;
  fromValue: string | null;
  toValue: string | null;
  comment: string | null;
  createdAt: Date;
}

// Argentine provinces and cities
const provinces = [
  'Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'Córdoba', 'Santa Fe', 
  'Mendoza', 'Tucumán', 'Entre Ríos', 'Salta', 'Misiones', 'Chaco'
];

const citiesByProvince: Record<string, string[]> = {
  'Buenos Aires': ['La Plata', 'Mar del Plata', 'Bahía Blanca', 'Tandil', 'Quilmes'],
  'Ciudad Autónoma de Buenos Aires': ['Palermo', 'Recoleta', 'Belgrano', 'San Telmo', 'Caballito'],
  'Córdoba': ['Córdoba Capital', 'Villa Carlos Paz', 'Río Cuarto', 'Alta Gracia'],
  'Santa Fe': ['Rosario', 'Santa Fe Capital', 'Rafaela', 'Venado Tuerto'],
  'Mendoza': ['Mendoza Capital', 'San Rafael', 'Godoy Cruz', 'Luján de Cuyo'],
  'Tucumán': ['San Miguel de Tucumán', 'Yerba Buena', 'Tafí Viejo'],
  'Entre Ríos': ['Paraná', 'Concordia', 'Gualeguaychú'],
  'Salta': ['Salta Capital', 'San Ramón de la Nueva Orán', 'Tartagal'],
  'Misiones': ['Posadas', 'Puerto Iguazú', 'Oberá'],
  'Chaco': ['Resistencia', 'Presidencia Roque Sáenz Peña', 'Villa Ángela']
};

const firstNames = [
  'Juan', 'María', 'Carlos', 'Ana', 'Luis', 'Laura', 'Diego', 'Sofía', 'Martín', 'Valentina',
  'Pablo', 'Lucía', 'Fernando', 'Camila', 'Andrés', 'Florencia', 'Santiago', 'Julieta', 'Nicolás', 'Agustina',
  'Gabriel', 'Micaela', 'Tomás', 'Rocío', 'Facundo', 'Milagros', 'Ignacio', 'Candela', 'Matías', 'Abril'
];

const lastNames = [
  'González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'García', 'Sánchez', 'Pérez', 'Romero', 'Torres',
  'Díaz', 'Álvarez', 'Ruiz', 'Jiménez', 'Hernández', 'Moreno', 'Muñoz', 'Castro', 'Ortiz', 'Vargas'
];

const plans = ['Basic', 'Pro', 'Enterprise'];
const categories: TicketCategory[] = ['billing', 'technical', 'account', 'general', 'feature_request'];
const subjects: Record<TicketCategory, string[]> = {
  billing: ['Problema con el pago', 'Solicitud de factura', 'Error en el cargo', 'Cambio de plan'],
  technical: ['Error en la aplicación', 'Problema de conexión', 'Bug en el sistema', 'Lentitud del servicio'],
  account: ['Cambio de email', 'Actualizar datos', 'Problema con login', 'Recuperar contraseña'],
  general: ['Consulta general', 'Información del servicio', 'Horarios de atención'],
  feature_request: ['Sugerencia de mejora', 'Nueva funcionalidad', 'Integración solicitada']
};

function randomDate(start: Date, end: Date): Date {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9);
}

// Generate users
export function generateUsers(count: number): User[] {
  const users: User[] = [];
  const usedEmails = new Set<string>();
  
  for (let i = 0; i < count; i++) {
    const firstName = randomItem(firstNames);
    const lastName = randomItem(lastNames);
    const province = randomItem(provinces);
    const city = randomItem(citiesByProvince[province] || [province]);
    
    let email: string;
    do {
      email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${Math.floor(Math.random() * 100)}@ejemplo.com`;
    } while (usedEmails.has(email));
    usedEmails.add(email);
    
    const createdAt = randomDate(new Date(2023, 0, 1), new Date());
    const updatedAt = randomDate(createdAt, new Date());
    
    users.push({
      id: generateId(),
      email,
      name: `${firstName} ${lastName}`,
      phone: `+5491${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      role: randomItem(['client', 'client', 'client', 'retailer', 'wholesaler'] as UserRole[]),
      province,
      city,
      address: `Av. ${randomItem(['Corrientes', 'Santa Fe', 'Rivadavia', 'Belgrano', 'San Martín'])} ${Math.floor(Math.random() * 5000)}`,
      isActive: Math.random() > 0.15,
      createdAt,
      updatedAt,
      lastLoginAt: Math.random() > 0.3 ? randomDate(createdAt, new Date()) : null
    });
  }
  
  return users.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

// Generate subscriptions
export function generateSubscriptions(users: User[]): Subscription[] {
  const subscriptions: Subscription[] = [];
  
  users.forEach(user => {
    if (Math.random() > 0.2) {
      const createdAt = randomDate(user.createdAt, new Date());
      const status = randomItem(['confirmed', 'confirmed', 'confirmed', 'pending', 'cancelled'] as SubscriptionStatus[]);
      
      subscriptions.push({
        id: generateId(),
        userId: user.id,
        status,
        plan: randomItem(plans),
        startDate: createdAt,
        endDate: status === 'cancelled' ? randomDate(createdAt, new Date()) : null,
        cancelReason: status === 'cancelled' ? randomItem(['Precio', 'No uso el servicio', 'Cambio de proveedor', 'Problemas técnicos']) : null,
        createdAt,
        updatedAt: randomDate(createdAt, new Date())
      });
    }
  });
  
  return subscriptions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

// Generate tickets
export function generateTickets(users: User[]): Ticket[] {
  const tickets: Ticket[] = [];
  const ticketCount = Math.floor(users.length * 0.5);
  
  for (let i = 0; i < ticketCount; i++) {
    const user = randomItem(users);
    const category = randomItem(categories);
    const createdAt = randomDate(new Date(2024, 0, 1), new Date());
    const status = randomItem(['open', 'open', 'in_progress', 'resolved', 'closed'] as TicketStatus[]);
    
    tickets.push({
      id: generateId(),
      userId: user.id,
      subject: randomItem(subjects[category]),
      message: `Hola, necesito ayuda con ${randomItem(subjects[category]).toLowerCase()}. Por favor contactarme lo antes posible.`,
      category,
      priority: randomItem(['low', 'medium', 'medium', 'high'] as TicketPriority[]),
      status,
      createdAt,
      updatedAt: randomDate(createdAt, new Date()),
      closedAt: status === 'closed' || status === 'resolved' ? randomDate(createdAt, new Date()) : null
    });
  }
  
  return tickets.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

// Generate activity logs
export function generateActivityLogs(subscriptions: Subscription[], tickets: Ticket[]): ActivityLog[] {
  const logs: ActivityLog[] = [];
  const admins = ['admin@crm.com', 'superadmin@crm.com'];
  
  subscriptions.slice(0, 30).forEach(sub => {
    if (sub.status === 'cancelled') {
      logs.push({
        id: generateId(),
        entityType: 'subscription',
        entityId: sub.id,
        action: 'status_change',
        admin: randomItem(admins),
        fromValue: 'confirmed',
        toValue: 'cancelled',
        comment: sub.cancelReason,
        createdAt: sub.updatedAt
      });
    }
  });
  
  tickets.slice(0, 40).forEach(ticket => {
    if (ticket.status !== 'open') {
      logs.push({
        id: generateId(),
        entityType: 'ticket',
        entityId: ticket.id,
        action: 'status_change',
        admin: randomItem(admins),
        fromValue: 'open',
        toValue: ticket.status,
        comment: null,
        createdAt: ticket.updatedAt
      });
    }
  });
  
  return logs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

// Initialize demo data
const users = generateUsers(150);
const subscriptions = generateSubscriptions(users);
const tickets = generateTickets(users);
const activityLogs = generateActivityLogs(subscriptions, tickets);

export const demoData = {
  users,
  subscriptions,
  tickets,
  activityLogs
};

// Utility functions for filtering
export function getUserById(id: string): User | undefined {
  return demoData.users.find(u => u.id === id);
}

export function getSubscriptionsByUserId(userId: string): Subscription[] {
  return demoData.subscriptions.filter(s => s.userId === userId);
}

export function getTicketsByUserId(userId: string): Ticket[] {
  return demoData.tickets.filter(t => t.userId === userId);
}

// Metrics helpers
export function getNewUsersCount(days: number): number {
  const since = new Date();
  since.setDate(since.getDate() - days);
  return demoData.users.filter(u => u.createdAt >= since).length;
}

export function getSubscriptionsByStatus(): Record<SubscriptionStatus, number> {
  return demoData.subscriptions.reduce((acc, sub) => {
    acc[sub.status] = (acc[sub.status] || 0) + 1;
    return acc;
  }, {} as Record<SubscriptionStatus, number>);
}

export function getTicketsByStatus(): Record<TicketStatus, number> {
  return demoData.tickets.reduce((acc, ticket) => {
    acc[ticket.status] = (acc[ticket.status] || 0) + 1;
    return acc;
  }, {} as Record<TicketStatus, number>);
}

export function getOpenTicketsCount(): number {
  return demoData.tickets.filter(t => t.status === 'open' || t.status === 'in_progress').length;
}
