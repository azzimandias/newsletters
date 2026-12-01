import { useState } from 'react';
import { DatePicker, Input, Select, Tooltip } from 'antd';
import dayjs from 'dayjs';

export function TableFilterHeading({ label, type = 'text', options, value, onChange }) {
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const active = focused || open || (value !== undefined && value !== null && value !== '');
  const common = {
    'aria-label': label,
    size: 'small',
    allowClear: true,
    variant: 'borderless',
    className: 'table-filter-heading__control',
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };

  let control;
  if (type === 'select') {
    control = <Select {...common} value={value} options={options} onChange={onChange}
      open={open} onOpenChange={setOpen} />;
  } else if (type === 'date') {
    control = <DatePicker {...common} format="DD.MM.YYYY" placeholder=" "
      value={value ? dayjs(value) : null} open={open} onOpenChange={setOpen}
      onChange={date => onChange(date?.format('YYYY-MM-DD'))} />;
  } else {
    control = <Input {...common} type={type === 'number' ? 'number' : 'text'} placeholder=" "
      value={value ?? ''} maxLength={type === 'number' ? undefined : 255}
      onChange={event => onChange(event.target.value)} />;
  }

  return <Tooltip title={`Фильтр по колонке "${label}"`}>
    <div className={`table-filter-heading${active ? ' table-filter-heading--active' : ''}`}>
      <span className="table-filter-heading__label">
        <span className="table-header-filter-label is-filterable">{label}</span>
      </span>
      {control}
    </div>
  </Tooltip>;
}
