import { Navigate, Route, Routes } from 'react-router';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { RequireRole } from '../features/auth/components/RequireRole';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { BrandsPage } from '../features/catalog/pages/BrandsPage';
import { CategoriesPage } from '../features/catalog/pages/CategoriesPage';
import { ColorsPage } from '../features/catalog/pages/ColorsPage';
import { ProductCreatePage } from '../features/catalog/pages/ProductCreatePage';
import { ProductDetailPage } from '../features/catalog/pages/ProductDetailPage';
import { ProductEditPage } from '../features/catalog/pages/ProductEditPage';
import { ProductsPage } from '../features/catalog/pages/ProductsPage';
import { SizesPage } from '../features/catalog/pages/SizesPage';
import { ExchangeRatesPage } from '../features/rates/pages/ExchangeRatesPage';
import { PricesPage } from '../features/prices/pages/PricesPage';
import { ProfilePage } from '../features/profile/pages/ProfilePage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { BalancesPage } from '../features/warehouse/pages/BalancesPage';
import { CountPage, IssuePage } from '../features/warehouse/pages/DocumentPage';
import { OpeningPage } from '../features/warehouse/pages/OpeningPage';
import { MovementsPage } from '../features/warehouse/pages/MovementsPage';
import { AuthLayout } from '../layouts/AuthLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { DashboardHomePage } from '../pages/DashboardHomePage';
import { viewRoles, type ModuleKey } from '../shared/access';
import { ModulePlaceholder } from '../shared/components/ModulePlaceholder';

const guarded = (key: ModuleKey, element: React.ReactNode) => {
  const roles = viewRoles(key);
  return roles === undefined ? (
    element
  ) : (
    <RequireRole roles={roles}>{element}</RequireRole>
  );
};

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route
        path="/"
        element={
          <RequireAuth>
            <DashboardLayout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardHomePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="change-password"
          element={<Navigate to="/profile?tab=password" replace />}
        />
        <Route path="users" element={guarded('users', <UsersPage />)} />

        <Route path="products" element={guarded('catalog', <ProductsPage />)} />
        <Route
          path="products/create"
          element={guarded('catalog', <ProductCreatePage />)}
        />
        <Route
          path="products/:id"
          element={guarded('catalog', <ProductDetailPage />)}
        />
        <Route
          path="products/:id/edit"
          element={guarded('catalog', <ProductEditPage />)}
        />
        <Route
          path="categories"
          element={guarded('catalog', <CategoriesPage />)}
        />
        <Route path="brands" element={guarded('catalog', <BrandsPage />)} />
        <Route path="sizes" element={guarded('catalog', <SizesPage />)} />
        <Route path="colors" element={guarded('catalog', <ColorsPage />)} />
        <Route
          path="warehouse"
          element={guarded('warehouse', <BalancesPage />)}
        />
        <Route
          path="warehouse/movements"
          element={guarded('warehouse', <MovementsPage />)}
        />
        <Route
          path="warehouse/opening"
          element={guarded('warehouse', <OpeningPage />)}
        />
        <Route
          path="warehouse/issue"
          element={guarded('warehouse', <IssuePage />)}
        />
        <Route
          path="warehouse/count"
          element={guarded('warehouse', <CountPage />)}
        />
        <Route path="prices" element={guarded('prices', <PricesPage />)} />
        <Route
          path="exchange-rates"
          element={guarded('rates', <ExchangeRatesPage />)}
        />

        <Route
          path="orders"
          element={guarded('orders', <ModulePlaceholder navKey="orders" />)}
        />
        <Route
          path="reports"
          element={guarded('reports', <ModulePlaceholder navKey="reports" />)}
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
