import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { BankAccount } from '../types/product.types';

// Generate simple unique ID
const generateId = () => Math.random().toString(36).substring(2, 15) + Date.now().toString(36);

interface BankAccountsEditorProps {
  accounts: BankAccount[];
  onChange: (accounts: BankAccount[]) => void;
  disabled?: boolean;
}

const BankAccountsEditor: React.FC<BankAccountsEditorProps> = ({ accounts, onChange, disabled }) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ bankName: '', bankAccount: '', bankAlias: '', accountHolder: '' });

  const resetForm = () => {
    setFormData({ bankName: '', bankAccount: '', bankAlias: '', accountHolder: '' });
    setShowForm(false);
    setEditingId(null);
  };

  const handleAdd = () => {
    setEditingId(null);
    setFormData({ bankName: '', bankAccount: '', bankAlias: '', accountHolder: '' });
    setShowForm(true);
  };

  const handleEdit = (account: BankAccount) => {
    setEditingId(account.id);
    setFormData({
      bankName: account.bankName,
      bankAccount: account.bankAccount,
      bankAlias: account.bankAlias,
      accountHolder: account.accountHolder,
    });
    setShowForm(true);
  };

  const handleSave = () => {
    if (!formData.bankAccount.trim() && !formData.bankAlias.trim()) {
      Alert.alert('Error', 'Ingresá al menos CBU/CVU o Alias');
      return;
    }
    if (!formData.accountHolder.trim()) {
      Alert.alert('Error', 'Ingresá el titular de la cuenta');
      return;
    }

    if (editingId) {
      onChange(accounts.map(a => a.id === editingId ? { ...a, ...formData } : a));
    } else {
      const newAccount: BankAccount = {
        id: generateId(),
        ...formData,
        isDefault: accounts.length === 0,
      };
      onChange([...accounts, newAccount]);
    }
    resetForm();
  };

  const handleDelete = (id: string) => {
    Alert.alert('Eliminar cuenta', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          const toDelete = accounts.find(a => a.id === id);
          let newAccounts = accounts.filter(a => a.id !== id);
          if (toDelete?.isDefault && newAccounts.length > 0) {
            newAccounts = newAccounts.map((a, i) => ({ ...a, isDefault: i === 0 }));
          }
          onChange(newAccounts);
          if (editingId === id) resetForm();
        },
      },
    ]);
  };

  const handleSetDefault = (id: string) => {
    onChange(accounts.map(a => ({ ...a, isDefault: a.id === id })));
  };

  return (
    <View>
      {/* List of accounts */}
      {accounts.map((account) => (
        <View key={account.id} style={[s.accountCard, account.isDefault && s.accountCardDefault]}>
          <View style={s.accountHeader}>
            <View style={{ flex: 1 }}>
              <View style={s.accountTitleRow}>
                <Text style={s.accountName}>{account.bankName || 'Cuenta'}</Text>
                {account.isDefault && (
                  <View style={s.defaultBadge}>
                    <Ionicons name="star" size={10} color={COLORS.primary} />
                    <Text style={s.defaultBadgeText}>Principal</Text>
                  </View>
                )}
              </View>
              {account.bankAlias ? <Text style={s.accountDetail}>Alias: {account.bankAlias}</Text> : null}
              {account.bankAccount ? <Text style={s.accountDetail}>CBU: {account.bankAccount}</Text> : null}
              <Text style={s.accountDetail}>Titular: {account.accountHolder}</Text>
            </View>
            <View style={s.accountActions}>
              {!account.isDefault && (
                <TouchableOpacity onPress={() => handleSetDefault(account.id)} disabled={disabled} style={s.actionBtn}>
                  <Ionicons name="star-outline" size={18} color={COLORS.gray} />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={() => handleEdit(account)} disabled={disabled} style={s.actionBtn}>
                <Ionicons name="pencil-outline" size={18} color={COLORS.gray} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(account.id)} disabled={disabled} style={s.actionBtn}>
                <Ionicons name="trash-outline" size={18} color="#E53935" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ))}

      {/* Add / Edit Form */}
      {showForm ? (
        <View style={s.formCard}>
          <Text style={s.formTitle}>{editingId ? 'Editar cuenta' : 'Nueva cuenta bancaria'}</Text>

          <Text style={s.formLabel}>Banco</Text>
          <TextInput
            style={s.formInput}
            placeholder="Ej: Banco Galicia, Mercado Pago"
            placeholderTextColor={COLORS.placeholder}
            value={formData.bankName}
            onChangeText={(v) => setFormData(p => ({ ...p, bankName: v }))}
            editable={!disabled}
          />

          <Text style={s.formLabel}>CBU / CVU</Text>
          <TextInput
            style={s.formInput}
            placeholder="22 dígitos"
            placeholderTextColor={COLORS.placeholder}
            value={formData.bankAccount}
            onChangeText={(v) => setFormData(p => ({ ...p, bankAccount: v }))}
            keyboardType="numeric"
            maxLength={22}
            editable={!disabled}
          />

          <Text style={s.formLabel}>Alias</Text>
          <TextInput
            style={s.formInput}
            placeholder="mi.alias.mp"
            placeholderTextColor={COLORS.placeholder}
            value={formData.bankAlias}
            onChangeText={(v) => setFormData(p => ({ ...p, bankAlias: v }))}
            editable={!disabled}
          />

          <Text style={s.formLabel}>Titular *</Text>
          <TextInput
            style={s.formInput}
            placeholder="Nombre del titular"
            placeholderTextColor={COLORS.placeholder}
            value={formData.accountHolder}
            onChangeText={(v) => setFormData(p => ({ ...p, accountHolder: v }))}
            editable={!disabled}
          />

          <View style={s.formButtons}>
            <TouchableOpacity style={s.cancelBtn} onPress={resetForm}>
              <Text style={s.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={disabled}>
              <Ionicons name="checkmark" size={18} color={COLORS.white} />
              <Text style={s.saveBtnText}>{editingId ? 'Guardar' : 'Agregar'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity style={s.addBtn} onPress={handleAdd} disabled={disabled}>
          <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
          <Text style={s.addBtnText}>Agregar cuenta bancaria</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  accountCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  accountCardDefault: {
    borderColor: COLORS.primary,
    backgroundColor: '#F0F9F6',
  },
  accountHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  accountTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  accountName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  defaultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#E0F2EE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  defaultBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.primary,
  },
  accountDetail: {
    fontSize: 12,
    color: COLORS.gray,
    marginTop: 1,
  },
  accountActions: {
    flexDirection: 'row',
    gap: 4,
  },
  actionBtn: {
    padding: 4,
  },
  formCard: {
    backgroundColor: '#F0F9F6',
    borderRadius: 10,
    padding: 14,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#D0E8DF',
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 10,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.gray,
    marginBottom: 4,
    marginTop: 8,
  },
  formInput: {
    borderWidth: 1,
    borderColor: '#C8DDD5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.white,
  },
  formButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 14,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  cancelBtnText: {
    fontSize: 13,
    color: COLORS.gray,
    fontWeight: '500',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  saveBtnText: {
    fontSize: 13,
    color: COLORS.white,
    fontWeight: '600',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
    marginTop: 4,
  },
  addBtnText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
  },
});

export default BankAccountsEditor;
