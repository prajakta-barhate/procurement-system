import {
  type Item,
  type ItemInput,
  type ItemUpdate,
  MAX_PAGE_SIZE,
  itemSchema,
} from '@procurement/shared';
import { createRecordApi } from '@/lib/record-api';

const itemApi = createRecordApi<Item, ItemInput, ItemUpdate>('items', itemSchema);

export const useItems = itemApi.useList;
export const useItem = itemApi.useOne;
export const useCreateItem = itemApi.useCreate;
export const useUpdateItem = itemApi.useUpdate;
export const useDeleteItem = itemApi.useDelete;

const ACTIVE_ITEMS_QUERY = {
  status: 'ACTIVE',
  sortBy: 'name',
  sortOrder: 'asc',
  page: 1,
  pageSize: MAX_PAGE_SIZE,
} as const;

/** Active items by name, for pickers such as requisition lines. */
export function useActiveItems() {
  return itemApi.useList(ACTIVE_ITEMS_QUERY);
}
