// Setup for scan.mjs / verify-locators.mjs on Toolshop: shows a search with no matches ("zzqxhammerless").
import { searchAfterGoto } from './search-hammer.mjs';

export default async function searchNoResults(page) {
  searchAfterGoto(page, 'zzqxhammerless');
}
