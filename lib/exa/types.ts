/** One page Exa returned: its text, and the page's own image when it has one. */
export interface ExaPage {
  url: string;
  title: string;
  text: string;
  image: string | null;
}
