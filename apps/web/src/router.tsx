import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/app-layout';
import { HomePage } from '@/features/home/pages/home-page';
import { ItemCreatePage } from '@/features/items/pages/item-create-page';
import { ItemDetailPage } from '@/features/items/pages/item-detail-page';
import { ItemEditPage } from '@/features/items/pages/item-edit-page';
import { ItemListPage } from '@/features/items/pages/item-list-page';
import { VendorCreatePage } from '@/features/vendors/pages/vendor-create-page';
import { VendorDetailPage } from '@/features/vendors/pages/vendor-detail-page';
import { VendorEditPage } from '@/features/vendors/pages/vendor-edit-page';
import { VendorListPage } from '@/features/vendors/pages/vendor-list-page';
import { NotFoundPage } from './not-found-page';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'vendors', element: <VendorListPage /> },
      { path: 'vendors/new', element: <VendorCreatePage /> },
      { path: 'vendors/:id', element: <VendorDetailPage /> },
      { path: 'vendors/:id/edit', element: <VendorEditPage /> },
      { path: 'items', element: <ItemListPage /> },
      { path: 'items/new', element: <ItemCreatePage /> },
      { path: 'items/:id', element: <ItemDetailPage /> },
      { path: 'items/:id/edit', element: <ItemEditPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
