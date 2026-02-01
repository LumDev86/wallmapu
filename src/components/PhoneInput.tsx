import React, { useMemo } from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';

interface PhoneInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  editable?: boolean;
  icon?: string;
}

const COUNTRY_CODE = '+54';

export default function PhoneInput({
  value,
  onChangeText,
  placeholder = '9111234567',
  editable = true,
  icon = 'call-outline',
}: PhoneInputProps) {
  const localNumber = useMemo(() => {
    if (value.startsWith(COUNTRY_CODE)) {
      return value.slice(COUNTRY_CODE.length);
    }
    return value;
  }, [value]);

  const handleChange = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '');
    onChangeText(COUNTRY_CODE + digits);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.codeContainer} activeOpacity={0.7}>
        <Text style={styles.flag}>🇦🇷</Text>
        <Text style={styles.codeText}>{COUNTRY_CODE}</Text>
        <Ionicons name="chevron-down" size={14} color="#999" />
      </TouchableOpacity>
      <View style={styles.inputContainer}>
        <Ionicons name={icon as any} size={20} color={icon === 'logo-whatsapp' ? '#25D366' : '#999'} />
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={COLORS.placeholder}
          value={localNumber}
          onChangeText={handleChange}
          keyboardType="phone-pad"
          editable={editable}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 50,
    gap: 4,
  },
  flag: {
    fontSize: 18,
  },
  codeText: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  inputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBackground,
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 50,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
  },
});
