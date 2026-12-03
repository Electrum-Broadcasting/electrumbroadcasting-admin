export type EntityUploadObserver = {
  start: () => boolean;
  confirm: () => void;
  unknown: (path: string) => void;
};
