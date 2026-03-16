import React, { useRef } from 'react';
import Papa from 'papaparse';
import { Upload } from 'lucide-react';

interface CSVImportProps {
  type: 'product' | 'customer';
  onImport: (data: any[]) => void;
}

export default function CSVImport({ type, onImport }: CSVImportProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data.map((row: any) => {
          if (type === 'product') {
            return {
              name: row.name,
              category: row.category || 'عام',
              unit: row.unit || 'قطعة',
              buy_price: parseFloat(row.buy_price) || 0,
              sell_price: parseFloat(row.sell_price) || 0,
              barcode: row.barcode || '',
              warehouse_qty: parseInt(row.warehouse_qty) || 0,
              warehouse_min: parseInt(row.warehouse_min) || 5,
              car_qty: parseInt(row.car_qty) || 0,
              car_min: parseInt(row.car_min) || 0,
            };
          } else {
            return {
              name: row.name,
              phone: row.phone || '',
              email: row.email || '',
              address: row.address || '',
            };
          }
        });
        onImport(data);
        if (fileInputRef.current) fileInputRef.current.value = '';
      },
    });
  };

  return (
    <div className="inline-block">
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".csv"
        className="hidden"
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center gap-2 px-4 py-2 bg-brand-500/10 hover:bg-brand-500/20 text-brand-500 rounded-xl transition-colors text-sm font-medium border border-brand-500/20"
      >
        <Upload className="w-4 h-4" />
        استيراد CSV
      </button>
    </div>
  );
}
