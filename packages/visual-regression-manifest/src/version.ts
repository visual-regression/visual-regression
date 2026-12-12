const VERSION_REGEX = /^(\d+)\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;

/**
 * Why a reader written for the format version `supported` cannot read a
 * manifest of the version `found`; `undefined` when it can. A stable version
 * is readable when its major is the reader's. A pre-release has no
 * compatibility promise, so it is readable only when it is exactly the
 * reader's own version.
 *
 * This module imports nothing, so a browser bundle can use it.
 */
export const specVersionMismatch = (
  found: string,
  supported: string,
): string | undefined => {
  const theirs = VERSION_REGEX.exec(found);
  const ours = VERSION_REGEX.exec(supported);
  if (!theirs || !ours || found === supported) return undefined;
  if (theirs[2]) {
    return `the manifest has the format version ${found}, a pre-release, and this reader is for ${supported}: pre-release versions are read only by the release that wrote them`;
  }
  if (theirs[1] !== ours[1]) {
    return `the manifest has the format version ${found} and this reader is for ${supported}: it reads major version ${ours[1]} only`;
  }
  return undefined;
};
