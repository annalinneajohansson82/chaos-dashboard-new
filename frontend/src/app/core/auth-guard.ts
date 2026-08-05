import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from './auth';

/** Blocks a route unless there is a live session. */
export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return auth.isLoggedIn() || inject(Router).createUrlTree(['/login']);
};

/** Keeps an already-logged-in user off the login page. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  return !auth.isLoggedIn() || inject(Router).createUrlTree(['/dashboard']);
};
