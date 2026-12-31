/**
 * What colour the sky has in a `direction` of length one, in the words of the
 * graphics card: pale at the horizon, and from there over its middle to its
 * top. The dome of the sky is painted with it, and water that mirrors the sky
 * works it out again. `towardsSun` is 1 where the sun stands.
 */
export const SKY_SUM = /* glsl */ `
    float height = direction.y;
    vec3 color = mix( uHorizon, uMiddle, smoothstep( -0.03, 0.2, height ) );
    color = mix( color, uTop, smoothstep( 0.15, 0.7, height ) );

    float towardsSun = max( dot( direction, uSunDirection ), 0.0 );
`;
