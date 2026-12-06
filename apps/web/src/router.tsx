import type { ComponentType } from 'react';
import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/app-layout';
import { LoadingState } from '@/components/page-states';
import { NotFoundPage } from './not-found-page';

/**
 * Loads a page's code the first time its route is visited, so the first download stays
 * small and each feature arrives as its own chunk.
 */
function lazyPage<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] });
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    // Shown once, while the first page's code loads.
    hydrateFallbackElement: (
      <LoadingState label="Loading…" className="mx-auto max-w-6xl px-4 py-8" />
    ),
    children: [
      {
        index: true,
        lazy: lazyPage(() => import('@/features/dashboard/pages/dashboard-page'), 'DashboardPage'),
      },
      {
        path: 'vendors',
        lazy: lazyPage(() => import('@/features/vendors/pages/vendor-list-page'), 'VendorListPage'),
      },
      {
        path: 'vendors/new',
        lazy: lazyPage(
          () => import('@/features/vendors/pages/vendor-create-page'),
          'VendorCreatePage',
        ),
      },
      {
        path: 'vendors/:id',
        lazy: lazyPage(
          () => import('@/features/vendors/pages/vendor-detail-page'),
          'VendorDetailPage',
        ),
      },
      {
        path: 'vendors/:id/edit',
        lazy: lazyPage(() => import('@/features/vendors/pages/vendor-edit-page'), 'VendorEditPage'),
      },
      {
        path: 'items',
        lazy: lazyPage(() => import('@/features/items/pages/item-list-page'), 'ItemListPage'),
      },
      {
        path: 'items/new',
        lazy: lazyPage(() => import('@/features/items/pages/item-create-page'), 'ItemCreatePage'),
      },
      {
        path: 'items/:id',
        lazy: lazyPage(() => import('@/features/items/pages/item-detail-page'), 'ItemDetailPage'),
      },
      {
        path: 'items/:id/edit',
        lazy: lazyPage(() => import('@/features/items/pages/item-edit-page'), 'ItemEditPage'),
      },
      {
        path: 'requisitions',
        lazy: lazyPage(
          () => import('@/features/requisitions/pages/requisition-list-page'),
          'RequisitionListPage',
        ),
      },
      {
        path: 'requisitions/new',
        lazy: lazyPage(
          () => import('@/features/requisitions/pages/requisition-create-page'),
          'RequisitionCreatePage',
        ),
      },
      {
        path: 'requisitions/:id',
        lazy: lazyPage(
          () => import('@/features/requisitions/pages/requisition-detail-page'),
          'RequisitionDetailPage',
        ),
      },
      {
        path: 'requisitions/:id/edit',
        lazy: lazyPage(
          () => import('@/features/requisitions/pages/requisition-edit-page'),
          'RequisitionEditPage',
        ),
      },
      {
        path: 'approvals',
        lazy: lazyPage(
          () => import('@/features/approvals/pages/approval-inbox-page'),
          'ApprovalInboxPage',
        ),
      },
      {
        path: 'purchase-orders',
        lazy: lazyPage(
          () => import('@/features/purchase-orders/pages/purchase-order-list-page'),
          'PurchaseOrderListPage',
        ),
      },
      {
        path: 'purchase-orders/new',
        lazy: lazyPage(
          () => import('@/features/purchase-orders/pages/purchase-order-create-page'),
          'PurchaseOrderCreatePage',
        ),
      },
      {
        path: 'purchase-orders/:id',
        lazy: lazyPage(
          () => import('@/features/purchase-orders/pages/purchase-order-detail-page'),
          'PurchaseOrderDetailPage',
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Printed without the app's header and menu.
    path: 'purchase-orders/:id/print',
    lazy: lazyPage(
      () => import('@/features/purchase-orders/pages/purchase-order-print-page'),
      'PurchaseOrderPrintPage',
    ),
    hydrateFallbackElement: (
      <LoadingState label="Loading…" className="mx-auto max-w-4xl px-6 py-8" />
    ),
  },
]);
