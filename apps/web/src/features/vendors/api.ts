import {
  MAX_PAGE_SIZE,
  type Vendor,
  type VendorInput,
  type VendorUpdate,
  vendorSchema,
} from '@procurement/shared';
import { createRecordApi } from '@/lib/record-api';

const vendorApi = createRecordApi<Vendor, VendorInput, VendorUpdate>('vendors', vendorSchema);

export const useVendors = vendorApi.useList;
export const useVendor = vendorApi.useOne;
export const useCreateVendor = vendorApi.useCreate;
export const useUpdateVendor = vendorApi.useUpdate;
export const useDeleteVendor = vendorApi.useDelete;

const ACTIVE_VENDORS_QUERY = {
  status: 'ACTIVE',
  sortBy: 'name',
  sortOrder: 'asc',
  page: 1,
  pageSize: MAX_PAGE_SIZE,
} as const;

/** Active vendors by name, for pickers such as a requisition's preferred vendor. */
export function useActiveVendors() {
  return vendorApi.useList(ACTIVE_VENDORS_QUERY);
}

const ALL_VENDORS_QUERY = {
  sortBy: 'name',
  sortOrder: 'asc',
  page: 1,
  pageSize: MAX_PAGE_SIZE,
} as const;

/** Every vendor by name, inactive ones included, for filters over past documents. */
export function useAllVendors() {
  return vendorApi.useList(ALL_VENDORS_QUERY);
}
