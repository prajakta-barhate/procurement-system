import { type Item, type ItemInput, type ItemUpdate, itemSchema } from '@procurement/shared';
import { createRecordApi } from '@/lib/record-api';

const itemApi = createRecordApi<Item, ItemInput, ItemUpdate>('items', itemSchema);

export const useItems = itemApi.useList;
export const useItem = itemApi.useOne;
export const useCreateItem = itemApi.useCreate;
export const useUpdateItem = itemApi.useUpdate;
export const useDeleteItem = itemApi.useDelete;
