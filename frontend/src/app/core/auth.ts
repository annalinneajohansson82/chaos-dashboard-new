import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export interface User {
  username: string;
}

/**
 * Session state for the whole app.
 *
 * The backend owns the session via an HttpOnly cookie — this service never sees
 * or stores a token. It only tracks "who does the server think I am", which is
 * why `restore()` has to ask the server rather than reading localStorage.
 */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);

  private readonly currentUser = signal<User | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isLoggedIn = computed(() => this.currentUser() !== null);

  /** Runs once at startup, before the first route resolves. */
  async restore(): Promise<void> {
    try {
      this.currentUser.set(await firstValueFrom(this.http.get<User>('/api/me')));
    } catch {
      this.currentUser.set(null);
    }
  }

  /** Throws on bad credentials — the login page turns that into a message. */
  async login(username: string, password: string): Promise<void> {
    this.currentUser.set(
      await firstValueFrom(this.http.post<User>('/api/login', { username, password })),
    );
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/logout', {}));
    } finally {
      this.currentUser.set(null);
    }
  }
}
