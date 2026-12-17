uniform sampler2D plate;
uniform vec2 crop;
uniform float horizon;
uniform float mobile;
uniform float haze;
varying vec2 vUv;
void main(){
  // One unit is one original camera frame. Mirror the distant margins so the
  // panorama has no cut edges. Beyond the hero, vary the cloud-bank profile.
  vec2 world = (vUv - 0.5) * vec2(5.0, 2.0) + 0.5;
  vec2 uv = (world - 0.5) * crop + vec2(mix(.5,.47,mobile),.5);
  if(mobile>.5) uv.x += .03*crop.x;
  float outside = max(0.,world.x-1.);
  uv.y += horizon * smoothstep(0.,.6,outside) * (.08*sin(outside*4.1)+.045*sin(outside*7.));
  uv.x = 1.-abs(mod(uv.x,2.)-1.);
  vec4 cloud = texture2D(plate,vec2(uv.x,clamp(uv.y,.001,.999)));
  cloud.rgb = mix(cloud.rgb,vec3(.812,.910,.969),haze);
  gl_FragColor = cloud;
}
