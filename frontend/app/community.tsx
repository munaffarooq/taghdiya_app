// Community feed: list posts, create post, like, comment
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useI18n } from '../src/i18n';
import { useAuth } from '../src/auth';
import { colors, radius, space } from '../src/theme';

export default function Community() {
  const router = useRouter();
  const { t, isRTL } = useI18n();
  const { user, api } = useAuth();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', image_url: '' });
  const [open, setOpen] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');

  const load = async () => {
    setLoading(true);
    try { setPosts(await api('/posts')); } catch {}
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!user) { router.push('/auth/login'); return; }
    if (!form.title || !form.body) { Alert.alert('!', 'Title and body required'); return; }
    try { await api('/posts', { method: 'POST', body: form });
      setForm({ title: '', body: '', image_url: '' }); setCreating(false); load();
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const like = async (pid: string) => {
    if (!user) { router.push('/auth/login'); return; }
    try { await api(`/posts/${pid}/like`, { method: 'POST' }); load(); } catch {}
  };

  const openPost = async (p: any) => {
    setOpen(p);
    try { const d = await api(`/posts/${p.id}`); setComments(d.comments); } catch {}
  };

  const submitComment = async () => {
    if (!user || !open || !newComment) return;
    try {
      await api(`/posts/${open.id}/comments`, { method: 'POST', body: { body: newComment } });
      setNewComment('');
      const d = await api(`/posts/${open.id}`); setComments(d.comments);
      load();
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={styles.iconBtn}><Ionicons name={isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.text} /></TouchableOpacity>
        <Text style={styles.title}>{t('community')}</Text>
        <TouchableOpacity testID="open-create" onPress={() => setCreating(true)} style={styles.iconBtn}><Ionicons name="add" size={22} color={colors.primary} /></TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> :
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 60, gap: 14 }}>
          {posts.map((p: any) => (
            <TouchableOpacity key={p.id} testID={`post-${p.id}`} style={styles.card} onPress={() => openPost(p)}>
              {p.image_url ? <Image source={{ uri: p.image_url }} style={styles.img} /> : null}
              <View style={{ padding: space.md }}>
                <Text style={styles.author}>{p.author_name}</Text>
                <Text style={styles.pTitle}>{p.title}</Text>
                <Text style={styles.pBody} numberOfLines={3}>{p.body}</Text>
                <View style={[styles.actions, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <TouchableOpacity testID={`like-${p.id}`} onPress={() => like(p.id)} style={[styles.action, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="heart" size={16} color={colors.danger} />
                    <Text style={styles.actionTxt}>{p.likes}</Text>
                  </TouchableOpacity>
                  <View style={[styles.action, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="chatbubble" size={16} color={colors.textDim} />
                    <Text style={styles.actionTxt}>{p.comment_count}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      }

      {/* Create post modal */}
      <Modal visible={creating} transparent animationType="slide" onRequestClose={() => setCreating(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>{t('shareStory')}</Text>
            <TextInput testID="post-title" value={form.title} onChangeText={(v) => setForm({ ...form, title: v })} placeholder={t('title2')} placeholderTextColor={colors.textMuted} style={styles.input} />
            <TextInput testID="post-body" value={form.body} onChangeText={(v) => setForm({ ...form, body: v })} placeholder={t('writePost')} placeholderTextColor={colors.textMuted} style={[styles.input, { minHeight: 100 }]} multiline />
            <TextInput testID="post-image" value={form.image_url} onChangeText={(v) => setForm({ ...form, image_url: v })} placeholder="Image URL (optional)" placeholderTextColor={colors.textMuted} style={styles.input} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity testID="submit-post" style={styles.btn} onPress={create}><Text style={styles.btnTxt}>{t('submit')}</Text></TouchableOpacity>
              <TouchableOpacity style={styles.btnGhost} onPress={() => setCreating(false)}><Text style={styles.btnGhostTxt}>{t('cancel')}</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Post detail + comments modal */}
      <Modal visible={!!open} transparent animationType="slide" onRequestClose={() => setOpen(null)}>
        <View style={styles.modalBg}>
          <View style={[styles.modal, { maxHeight: '85%' }]}>
            <ScrollView>
              <Text style={styles.author}>{open?.author_name}</Text>
              <Text style={styles.pTitle}>{open?.title}</Text>
              <Text style={[styles.pBody, { marginTop: 8 }]}>{open?.body}</Text>
              <Text style={[styles.subSection, { marginTop: space.lg }]}>{t('comments')} ({comments.length})</Text>
              {comments.map((c: any) => (
                <View key={c.id} style={styles.commentRow}>
                  <Text style={styles.cAuthor}>{c.author_name}</Text>
                  <Text style={styles.cBody}>{c.body}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={[{ flexDirection: 'row', gap: 8, marginTop: 10 }]}>
              <TextInput testID="new-comment" value={newComment} onChangeText={setNewComment} placeholder={t('addComment')} placeholderTextColor={colors.textMuted} style={[styles.input, { flex: 1 }]} />
              <TouchableOpacity testID="post-comment-btn" onPress={submitComment} style={styles.sendBtn}><Ionicons name="send" size={18} color={colors.primaryText} /></TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setOpen(null)} style={{ marginTop: 8, alignSelf: 'center' }}>
              <Text style={{ color: colors.textDim }}>{t('cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.md },
  iconBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden' },
  img: { width: '100%', height: 200 },
  author: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  pTitle: { color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 4 },
  pBody: { color: colors.textDim, fontSize: 13, marginTop: 6, lineHeight: 19 },
  actions: { gap: 16, marginTop: 10 },
  action: { alignItems: 'center', gap: 4 },
  actionTxt: { color: colors.textDim, fontSize: 12, fontWeight: '600' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modal: { backgroundColor: colors.bg, padding: space.lg, borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 10 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  subSection: { color: colors.text, fontWeight: '800', fontSize: 14 },
  input: { backgroundColor: colors.card, color: colors.text, padding: 12, borderRadius: radius.md, fontSize: 14 },
  btn: { flex: 1, backgroundColor: colors.primary, padding: 14, borderRadius: radius.full, alignItems: 'center' },
  btnTxt: { color: colors.primaryText, fontWeight: '900' },
  btnGhost: { paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  btnGhostTxt: { color: colors.text, fontWeight: '700' },
  commentRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  cAuthor: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  cBody: { color: colors.text, fontSize: 13, marginTop: 2 },
  sendBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
});
