import type { Component } from 'vue';

export interface LegalSection {
  number: string;
  title: string;
  id: string;
}

export interface LegalDocumentLocale {
  body: Component;
  sections: LegalSection[];
}
