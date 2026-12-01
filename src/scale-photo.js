import { loadOcrReader } from './ocr.js';

export { prepareOcrPhoto as prepareScalePhoto } from './ocr.js';
export const loadScaleReader = () => loadOcrReader('eng', '7');
