/// <reference types="vite/client" />

/** Where the live site is, from "homepage" in package.json. */
declare const __SITE__: string;

declare module '*.css';
declare module '@fontsource-variable/archivo/wdth.css';

declare module 'virtual:zones' {
  const data: {
    list: [zone: string, countryCode: string, country: string, cities: string[]][];
    aliases: Record<string, string>;
  };
  export default data;
}

declare module 'virtual:holidays' {
  const data: {
    from: number;
    to: number;
    /** region code, then holiday name, then dates as yyyymmdd numbers */
    regions: Record<string, Record<string, number[]>>;
  };
  export default data;
}
