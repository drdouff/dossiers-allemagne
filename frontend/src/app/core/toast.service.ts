import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  type: 'success' | 'danger' | 'info';
  text: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  show(text: string, type: Toast['type'] = 'success'): void {
    const toast = { id: this.nextId++, type, text };
    this.toasts.update((t) => [...t, toast]);
    setTimeout(() => this.dismiss(toast.id), 4000);
  }

  error(err: unknown, fallback = 'Une erreur est survenue'): void {
    let text = fallback;
    if (err instanceof HttpErrorResponse) {
      const detail = err.error?.detail;
      if (typeof detail === 'string') text = detail;
      else if (Array.isArray(detail) && detail.length) text = detail.map((d: any) => `${d.loc?.slice(-1)[0] ?? ''} : ${d.msg}`).join(' · ');
      else if (err.status === 0) text = 'Serveur injoignable';
    }
    this.show(text, 'danger');
  }

  dismiss(id: number): void {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
