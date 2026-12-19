// Setup for scan.mjs / verify-locators.mjs on Toolshop: shows the search results for "hammer".
// The home-page search is client-side (the URL does not change), and both tools call page.goto(store.url)
// after the setup runs. So this setup wraps page.goto: after every navigation to the home page it runs the search.
export const SEARCH_TERM = 'hammer';

export function searchAfterGoto(page, term) {
  const goto = page.goto.bind(page);
  page.goto = async (url, options) => {
    const res = await goto(url, options);
    if (new URL(page.url()).pathname === '/') {
      await page.getByTestId('search-query').fill(term);
      await page.getByTestId('search-submit').click();
      await page.getByTestId('search-caption').waitFor({ timeout: 15000 }).catch(() => {});
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
    }
    return res;
  };
}

export default async function searchHammer(page) {
  searchAfterGoto(page, SEARCH_TERM);
}
