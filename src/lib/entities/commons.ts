/**
 * A profile's picture: the file Wikidata names for the person (P18) or the
 * outlet's logo (P154), shown straight from Wikimedia Commons. Nothing is
 * copied or stored here: the page links the image at the size it needs, and
 * the credit links the file's own page, which names its author and licence.
 */
export interface ProfileImage {
  /** The picture at a width, served by Wikimedia. */
  src: string;
  /** The file's page on Wikimedia Commons: author, licence, original. */
  page: string;
}

const IMAGE_FILE = /\.(jpe?g|png|webp|gif|svg|tiff?)$/i;

export function commonsImage(file: string | null | undefined, width = 480): ProfileImage | null {
  if (!file || !IMAGE_FILE.test(file)) return null;
  const name = encodeURIComponent(file.trim().replace(/ /g, '_'));
  return {
    src: `https://commons.wikimedia.org/wiki/Special:FilePath/${name}?width=${width}`,
    page: `https://commons.wikimedia.org/wiki/File:${name}`,
  };
}
