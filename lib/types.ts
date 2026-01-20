export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  createdAt: number;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  taxNumber?: string;
  address?: string;
  categories: CustomerCategory[];
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export type CustomerCategory = "VIP" | "Potansiyel" | "Aktif" | "Pasif";

export interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  currency: "TL" | "USD" | "EUR";
  method: "cash" | "bank_transfer" | "credit_card" | "check";
  date: number;
  notes?: string;
  createdAt: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  quoteId?: string;
  items: InvoiceItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  currency: "TL" | "USD" | "EUR";
  paidAmount: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  issueDate: number;
  dueDate: number;
  notes?: string;
  createdAt: number;
}

export interface InvoiceItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  title: string;
  description?: string;
  items: QuoteItem[];
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  currency: "TL" | "USD" | "EUR";
  status: "draft" | "sent" | "approved" | "rejected";
  validUntil: number;
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface QuoteItem {
  serviceId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Appointment {
  id: string;
  title: string;
  customerId?: string;
  customerName?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  description?: string;
  reminder?: "none" | "15min" | "1hour" | "1day";
  color: "blue" | "green" | "red" | "purple" | "orange";
  createdBy: string;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  customerId?: string;
  customerName?: string;
  projectId?: string; // Linked Project
  projectName?: string;
  dueDate: string; // YYYY-MM-DD
  priority: "low" | "normal" | "high" | "urgent";
  status: "todo" | "in_progress" | "done";
  createdBy: string;
  createdAt: number;
  updatedAt: number;
}

export interface CustomerActivity {
  id: string;
  customerId: string;
  type: "call" | "email" | "meeting" | "note";
  title: string;
  description?: string;
  date: number;
  createdBy: string;
  createdAt: number;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  defaultPrice: number;
  currency: "TL" | "USD" | "EUR";
  isActive: boolean;
  createdAt: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  customerId?: string;
  assignedTo?: string;
  dueDate: number;
  priority: "low" | "medium" | "high";
export interface CompanySettings {
  name: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  taxOffice?: string;
  taxNumber?: string;
}

export interface DefaultSettings {
  taxRate: number;
  currency: "TL" | "USD" | "EUR";
}

export interface Project {
  id: string;
  title: string;
  customerId: string;
  customerName: string;
  type: string; // From Settings
  status: string; // From Settings
  startDate: number;
  deadline?: number;
  description?: string;
  budget?: number;
  progress: number; // 0-100
  createdAt: number;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  name: string;
  url: string;
  type: string; // MIME type
  size: number; // bytes
  tag?: string; // User defined tag e.g. "Başvuru Formu"
  uploadedBy: string;
  uploadedAt: number;
}

export interface Settings {
  company: CompanySettings;
  defaults: DefaultSettings;
  categories: string[];
  paymentMethods: string[];
  projectTypes: string[]; // Dynamic project types e.g. "KOSGEB", "TÜBİTAK"
  projectStatuses: { label: string; color: string }[]; // Dynamic statuses with colors
}
