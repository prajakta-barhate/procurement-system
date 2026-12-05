import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/app-layout';
import { HomePage } from '@/features/home/pages/home-page';
import { VendorCreatePage } from '@/features/vendors/pages/vendor-create-page';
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
      { path: 'vendors/:id/edit', element: <VendorEditPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
