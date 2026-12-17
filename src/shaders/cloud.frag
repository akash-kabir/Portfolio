uniform sampler2D cloudMap;
uniform float haze;
varying float vOpacity;
varying vec2 vUv;

void main() {
  vec4 cloud = texture2D(cloudMap, vUv);
  gl_FragColor = vec4(mix(cloud.rgb,vec3(.81,.91,.97),haze), cloud.a * vOpacity);
  #include <colorspace_fragment>
}
