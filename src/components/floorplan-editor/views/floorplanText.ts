import { localizeWithFallback } from '../../../api';

export const floorplanText = (key: string, fallback: string, parameters: string[] = null, replacements: string[] = null): string =>
    localizeWithFallback(`floor.plan.editor.${key}`, fallback, parameters, replacements);
