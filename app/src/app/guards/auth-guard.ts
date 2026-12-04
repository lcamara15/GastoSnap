import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { Auth } from '../services/auth';

export const authGuard: CanActivateFn = async () => {

  const autenticacion = inject(Auth);
  const navegacion = inject(Router);

  const accesoPermitido = await autenticacion.sesionActiva();

  if (accesoPermitido) {
    return true;
  }

  return navegacion.createUrlTree(['/login']);
};
