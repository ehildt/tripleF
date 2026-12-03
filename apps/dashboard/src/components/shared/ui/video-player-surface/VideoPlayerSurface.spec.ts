import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import VideoPlayerSurface from './VideoPlayerSurface.vue';

describe('VideoPlayerSurface', () => {
  it('renders a native video tag and toggles interaction without remounting', async () => {
    const wrapper = mount(VideoPlayerSurface, {
      props: {
        videoUrl: 'https://example.com/video.mp4',
        embedSrc: '',
        isDirectVideo: true,
        isUnembeddable: false,
      },
    });
    const video = wrapper.find('video');
    expect(video.exists()).toBe(true);
    expect(video.attributes('src')).toBe('https://example.com/video.mp4');
    expect(video.attributes('autoplay')).toBe('');
    expect(video.attributes('controls')).toBeUndefined();
    expect(video.attributes('tabindex')).toBe('-1');
    expect(video.classes()).not.toContain(
      'video-player-surface__player--interactive',
    );

    const element = video.element;
    await wrapper.setProps({ areProviderControlsEnabled: true });
    expect(video.attributes('controls')).toBe('');
    expect(video.attributes('tabindex')).toBe('0');
    expect(video.classes()).toContain(
      'video-player-surface__player--interactive',
    );
    expect(video.element).toBe(element);
  });

  it('renders an iframe and toggles interaction without changing its source', async () => {
    const wrapper = mount(VideoPlayerSurface, {
      props: {
        videoUrl: 'https://example.com/video',
        embedSrc: 'https://example.com/embed/video',
        isDirectVideo: false,
        isUnembeddable: false,
      },
    });
    const iframe = wrapper.find('iframe');
    expect(iframe.exists()).toBe(true);
    expect(iframe.attributes('src')).toBe('https://example.com/embed/video');
    expect(iframe.attributes('tabindex')).toBe('-1');
    expect(iframe.classes()).not.toContain(
      'video-player-surface__player--interactive',
    );

    const element = iframe.element;
    await wrapper.setProps({ areProviderControlsEnabled: true });
    expect(iframe.attributes('src')).toBe('https://example.com/embed/video');
    expect(iframe.attributes('tabindex')).toBe('0');
    expect(iframe.classes()).toContain(
      'video-player-surface__player--interactive',
    );
    expect(iframe.element).toBe(element);
  });

  it('renders a fallback link for unembeddable URLs', () => {
    const wrapper = mount(VideoPlayerSurface, {
      props: {
        videoUrl: 'https://example.com/watch',
        embedSrc: '',
        isDirectVideo: false,
        isUnembeddable: true,
      },
    });
    const link = wrapper.find('a');
    expect(link.exists()).toBe(true);
    expect(link.attributes('href')).toBe('https://example.com/watch');
  });

  it('emits setPlayerElement with the mounted element', () => {
    const wrapper = mount(VideoPlayerSurface, {
      props: {
        videoUrl: 'https://example.com/video.mp4',
        embedSrc: '',
        isDirectVideo: true,
        isUnembeddable: false,
      },
    });
    expect(wrapper.emitted('setPlayerElement')).toBeTruthy();
    const event = wrapper.emitted('setPlayerElement')![0];
    expect(event[0]).toBeInstanceOf(HTMLVideoElement);
  });

  it('uses the provided remount key', () => {
    const wrapper = mount(VideoPlayerSurface, {
      props: {
        videoUrl: 'https://example.com/video.mp4',
        embedSrc: '',
        isDirectVideo: true,
        isUnembeddable: false,
        remountKey: 'custom-key',
      },
    });
    expect(wrapper.find('video').exists()).toBe(true);
  });
});
