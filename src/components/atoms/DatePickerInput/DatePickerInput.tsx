import React from 'react';
import { StyledDateInput } from './DatePickerInput.styles';

interface DatePickerInputProps {
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  min?: string;
  max?: string;
  className?: string;
}

export const DatePickerInput: React.FC<DatePickerInputProps> = ({ 
  value, 
  onChange, 
  min,
  max, 
  className 
}) => {
  return (
    <StyledDateInput
      type="date"
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      className={className}
    />
  );
};
