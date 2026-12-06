import {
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
