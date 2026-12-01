import { QueryClient } from '@tanstack/react-query';
import { toAppError } from './errors';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        retry: (count, err) => {
          const k = toAppError(err).kind;
          return (k === 'network' || k === 'unknown') && count < 2;
        },
      },
    },
  });
}
