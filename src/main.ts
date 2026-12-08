import { registerLocaleData } from '@angular/common';
import localeCo from '@angular/common/locales/es-CO';
import { LOCALE_ID } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { CatalogComponent } from './catalog/catalog.component.js';

registerLocaleData(localeCo);
bootstrapApplication(CatalogComponent, { providers: [{ provide: LOCALE_ID, useValue: 'es-CO' }] })
  .catch(error => console.error(error));
