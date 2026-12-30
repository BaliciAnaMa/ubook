import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { conditionNames, formatPrice, offerNames, statusNames } from './catalog-ui';
import type { Listing } from './catalog-api';

export function AdminListingsTable({ items, renderActions }: {
  items: Listing[];
  renderActions: (item: Listing) => ReactNode;
}) {
  return <div className="card admin-table-scroll" role="region" aria-label="Tabelul anunțurilor" tabIndex={0}>
    <table className="admin-table">
      <thead>
        <tr><th scope="col">Anunț</th><th scope="col">Ofertă</th><th scope="col">Stare</th><th scope="col">Acțiuni</th></tr>
      </thead>
      <tbody>
        {items.map(item => <tr key={item.id}>
          <th scope="row"><Link to={'/materiale/' + item.id}>{item.title}</Link><div className="muted">{item.discipline.name}</div></th>
          <td>{offerNames[item.kind]}{item.priceCents !== null && ' · ' + formatPrice(item.priceCents)}</td>
          <td>{statusNames[item.status]}{item.status === 'ACTIVE' && item.reserved && ' · Rezervat'}<div className="muted">{conditionNames[item.condition]}</div></td>
          <td>{renderActions(item)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
