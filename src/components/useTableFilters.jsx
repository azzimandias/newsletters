import { useState } from 'react';
import { TableFilterHeading } from './TableFilterHeading';

export function useTableFilters() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({});

  function updateFilter(key, value) {
    setPage(1);
    setFilters(previous => {
      const next = { ...previous };
      if (value !== undefined && value !== null && value !== '') next[key] = value;
      else delete next[key];
      return next;
    });
  }

  function heading(label, key, options, type = 'text') {
    return <TableFilterHeading
      label={label}
      type={options ? 'select' : type}
      options={options}
      value={filters[key]}
      onChange={value => updateFilter(key, value)}
    />;
  }

  return { page, setPage, filters, heading };
}
