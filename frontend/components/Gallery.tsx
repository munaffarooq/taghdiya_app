// Reusable Image Gallery + optional video link button
import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, TouchableOpacity, Linking, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, space } from '../src/theme';

export default function Gallery({ images, video }: { images: string[]; video?: string }) {
  const [active, setActive] = useState(0);
  if (!images || images.length === 0) return null;
  const open = (url: string) => {
    if (Platform.OS === 'web') window.open(url, '_blank');
    else Linking.openURL(url);
  };
  return (
    <View>
      <Image source={{ uri: images[active] }} style={styles.main} />
      {(images.length > 1 || video) && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
          {images.map((u, i) => (
            <TouchableOpacity key={i} testID={`thumb-${i}`} onPress={() => setActive(i)} style={[styles.thumbWrap, active === i && styles.thumbActive]}>
              <Image source={{ uri: u }} style={styles.thumb} />
            </TouchableOpacity>
          ))}
          {video && (
            <TouchableOpacity testID="video-btn" onPress={() => open(video)} style={styles.videoBtn}>
              <Ionicons name="play-circle" size={32} color={colors.primary} />
              <Text style={styles.videoTxt}>Video</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  main: { width: '100%', height: 280, backgroundColor: colors.card },
  thumbs: { padding: space.md, gap: 8 },
  thumbWrap: { width: 60, height: 60, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbActive: { borderColor: colors.primary },
  thumb: { width: '100%', height: '100%' },
  videoBtn: { width: 60, height: 60, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, gap: 2 },
  videoTxt: { color: colors.primary, fontSize: 10, fontWeight: '700' },
});
